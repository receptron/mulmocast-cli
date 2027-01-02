import test from "node:test";
import assert from "node:assert";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { buffer } from "node:stream/consumers";
import yauzl, { type Entry, type ZipFile } from "yauzl";
import { ZipBuilder } from "../../src/utils/zip.js";
import { trackedTmpDirs } from "../tmp_dirs.js";

const DEFLATE = 8;

const makeTmpDir = trackedTmpDirs("mulmo-zip-");

const openZip = (zipPath: string) =>
  new Promise<ZipFile>((resolve, reject) => yauzl.open(zipPath, { lazyEntries: true }, (err, zip) => (err ? reject(err) : resolve(zip))));

const readEntry = (zip: ZipFile, entry: Entry) =>
  new Promise<Buffer>((resolve, reject) => zip.openReadStream(entry, (err, stream) => (err ? reject(err) : buffer(stream).then(resolve, reject))));

interface ZipEntry {
  name: string;
  body: string;
  mode: number;
  compressionMethod: number;
  modifiedAt: Date;
}

const readZip = async (zipPath: string): Promise<ZipEntry[]> => {
  const zip = await openZip(zipPath);
  const entries: ZipEntry[] = [];
  return new Promise((resolve, reject) => {
    zip.on("error", reject);
    zip.on("end", () => resolve(entries));
    zip.on("entry", (entry: Entry) => {
      readEntry(zip, entry).then((body) => {
        entries.push({
          name: entry.fileName,
          body: body.toString("utf8"),
          mode: entry.externalFileAttributes >>> 16,
          compressionMethod: entry.compressionMethod,
          modifiedAt: entry.getLastModDate(),
        });
        zip.readEntry();
      }, reject);
    });
    zip.readEntry();
  });
};

const namesAndBodies = (entries: ZipEntry[]) => entries.map(({ name, body }) => [name, body]);

const writeFile = (dir: string, name: string, body: string) => {
  const filePath = path.join(dir, name);
  fs.writeFileSync(filePath, body);
  return filePath;
};

test("ZipBuilder keeps files in the order they were added, under their names", async () => {
  const dir = makeTmpDir();
  const zipPath = path.join(dir, "out.zip");
  const zipper = new ZipBuilder(zipPath);
  zipper.addFile(writeFile(dir, "large.txt", "x".repeat(300_000)));
  zipper.addFile(writeFile(dir, "音声.mp3", "audio"), "声.mp3");
  zipper.addFile(writeFile(dir, "empty.txt", ""));
  zipper.addFile(path.join(dir, "音声.mp3"), "声.mp3");

  assert.strictEqual(await zipper.finalize(), zipPath);
  assert.deepStrictEqual(namesAndBodies(await readZip(zipPath)), [
    ["large.txt", "x".repeat(300_000)],
    ["声.mp3", "audio"],
    ["empty.txt", ""],
    ["声.mp3", "audio"],
  ]);
});

test("ZipBuilder compresses, and keeps the file mode", { skip: process.platform === "win32" }, async () => {
  const dir = makeTmpDir();
  const source = writeFile(dir, "a.txt", "a".repeat(10_000));
  fs.chmodSync(source, 0o640);
  const zipper = new ZipBuilder(path.join(dir, "out.zip"));
  zipper.addFile(source);
  const [entry] = await readZip(await zipper.finalize());
  assert.strictEqual(entry.mode, 0o100640);
  assert.strictEqual(entry.compressionMethod, DEFLATE);
});

test("ZipBuilder stores what a symbolic link points to", { skip: process.platform === "win32" }, async () => {
  const dir = makeTmpDir();
  fs.symlinkSync(writeFile(dir, "target.txt", "target"), path.join(dir, "link.txt"));
  const zipper = new ZipBuilder(path.join(dir, "out.zip"));
  zipper.addFile(path.join(dir, "link.txt"));
  const [entry] = await readZip(await zipper.finalize());
  assert.deepStrictEqual([entry.name, entry.body, entry.mode & 0o170000], ["link.txt", "target", 0o100000]);
});

// Node reports such a date as one far in the future on Windows.
test("ZipBuilder accepts a file dated before 1970", { skip: process.platform === "win32" }, async () => {
  const dir = makeTmpDir();
  const source = writeFile(dir, "old.txt", "old");
  const before1970 = new Date(-100_000);
  fs.utimesSync(source, before1970, before1970);
  assert.ok(fs.statSync(source).mtimeMs < 0);
  const zipper = new ZipBuilder(path.join(dir, "out.zip"));
  zipper.addFile(source);
  assert.deepStrictEqual(namesAndBodies(await readZip(await zipper.finalize())), [["old.txt", "old"]]);
});

test("ZipBuilder keeps the time a file was last changed", async () => {
  const dir = makeTmpDir();
  const source = writeFile(dir, "a.txt", "a");
  const changedAt = new Date(2024, 4, 6, 7, 8, 10);
  fs.utimesSync(source, changedAt, changedAt);
  const zipper = new ZipBuilder(path.join(dir, "out.zip"));
  zipper.addFile(source);
  const [entry] = await readZip(await zipper.finalize());
  assert.deepStrictEqual(entry.modifiedAt, changedAt);
});

test("ZipBuilder with nothing added still writes a readable archive", async () => {
  const zipPath = path.join(makeTmpDir(), "out.zip");
  await new ZipBuilder(zipPath).finalize();
  assert.deepStrictEqual(await readZip(zipPath), []);
});

test("ZipBuilder refuses a missing source and any use after finalize", async () => {
  const dir = makeTmpDir();
  const zipper = new ZipBuilder(path.join(dir, "out.zip"));
  assert.throws(() => zipper.addFile(path.join(dir, "missing.txt")), /File not found/);
  assert.deepStrictEqual(fs.readdirSync(dir), []);
  await zipper.finalize();
  assert.throws(() => zipper.addFile(dir), /after finalize/);
  await assert.rejects(zipper.finalize(), /already been finalized/);
});

test("ZipBuilder.finalize rejects when the archive cannot be made", async () => {
  const dir = makeTmpDir();
  const source = writeFile(dir, "a.txt", "a");
  const build = (outputPath: string, filePath: string, nameInZip?: string) => {
    const zipper = new ZipBuilder(path.join(dir, outputPath));
    zipper.addFile(filePath, nameInZip);
    return zipper;
  };
  await assert.rejects(build("no-such-folder/out.zip", source).finalize(), { code: "ENOENT" });
  await assert.rejects(build("out.zip", dir).finalize(), /Not a file/);
  await assert.rejects(build("out.zip", source, "../a.txt").finalize(), /invalid relative path/);

  const vanished = build("out.zip", source);
  fs.rmSync(source);
  await assert.rejects(vanished.finalize(), { code: "ENOENT" });
});

test("ZipBuilder.finalize closes the source it was reading when the archive fails", async (t) => {
  const dir = makeTmpDir();
  const large = writeFile(dir, "large.bin", "");
  fs.writeFileSync(large, randomBytes(4 * 1024 * 1024));
  const opened = t.mock.method(fs, "createReadStream");
  const failWith = async (outputPath: string, nameInZip: string, expected: RegExp) => {
    const zipper = new ZipBuilder(path.join(dir, outputPath));
    zipper.addFile(large);
    zipper.addFile(large, nameInZip);
    await assert.rejects(zipper.finalize(), expected);
  };
  await failWith("out.zip", "../large.bin", /invalid relative path/);
  await failWith("no-such-folder/out.zip", "copy.bin", /ENOENT/);

  const readers = opened.mock.calls.map(({ result }) => result);
  assert.strictEqual(readers.length, 2);
  assert.ok(readers.every((reader) => reader?.destroyed));
});

test("ZipBuilder.finalize rejects when a source fails or changes size while it is read", { timeout: 10_000 }, async (t) => {
  const dir = makeTmpDir();
  const source = path.join(dir, "large.bin");
  const openReader = fs.createReadStream;
  const finalizeWith = async (onFirstChunk: (reader: fs.ReadStream) => void) => {
    fs.writeFileSync(source, randomBytes(1024 * 1024));
    const opened = t.mock.method(fs, "createReadStream", (filePath: string) => {
      const reader = openReader(filePath);
      return reader.once("data", () => onFirstChunk(reader));
    });
    const zipper = new ZipBuilder(path.join(dir, "out.zip"));
    zipper.addFile(source);
    await zipper.finalize().finally(() => opened.mock.restore());
  };
  await assert.rejects(
    finalizeWith((reader) => reader.destroy(new Error("disk failed"))),
    /disk failed/,
  );
  await assert.rejects(
    finalizeWith(() => fs.truncateSync(source, 10)),
    /unexpected number of bytes/,
  );
});
