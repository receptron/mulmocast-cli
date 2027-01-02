import test from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { buffer } from "node:stream/consumers";
import yauzl, { type Entry, type ZipFile } from "yauzl";
import { ZipBuilder } from "../../src/utils/zip.js";
import { trackedTmpDirs } from "../tmp_dirs.js";

const makeTmpDir = trackedTmpDirs("mulmo-zip-");

const openZip = (zipPath: string) =>
  new Promise<ZipFile>((resolve, reject) => yauzl.open(zipPath, { lazyEntries: true }, (err, zip) => (err ? reject(err) : resolve(zip))));

const readEntry = (zip: ZipFile, entry: Entry) =>
  new Promise<Buffer>((resolve, reject) => zip.openReadStream(entry, (err, stream) => (err ? reject(err) : buffer(stream).then(resolve, reject))));

const readZip = async (zipPath: string): Promise<[string, string][]> => {
  const zip = await openZip(zipPath);
  const contents: [string, string][] = [];
  return new Promise((resolve, reject) => {
    zip.on("error", reject);
    zip.on("end", () => resolve(contents));
    zip.on("entry", async (entry: Entry) => {
      const body = entry.fileName.endsWith("/") ? "" : (await readEntry(zip, entry)).toString("utf8");
      contents.push([entry.fileName, body]);
      zip.readEntry();
    });
    zip.readEntry();
  });
};

const writeFile = (dir: string, name: string, body: string) => {
  const filePath = path.join(dir, name);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, body);
  return filePath;
};

test("ZipBuilder keeps files in the order they were added, under their names", async () => {
  const dir = makeTmpDir();
  const zipPath = path.join(dir, "out.zip");
  const zipper = new ZipBuilder(zipPath);
  zipper.addFile(writeFile(dir, "src/large.txt", "x".repeat(300_000)));
  zipper.addFile(writeFile(dir, "src/音声.mp3", "audio"), "声.mp3");
  zipper.addFiles([writeFile(dir, "src/empty.txt", ""), { path: writeFile(dir, "src/a.txt", "a"), name: "renamed.txt" }]);
  zipper.addContent("text", "text.json");
  zipper.addContent(Buffer.from("bytes"), "bytes.bin");

  assert.strictEqual(await zipper.finalize(), zipPath);
  assert.deepStrictEqual(await readZip(zipPath), [
    ["large.txt", "x".repeat(300_000)],
    ["声.mp3", "audio"],
    ["empty.txt", ""],
    ["renamed.txt", "a"],
    ["text.json", "text"],
    ["bytes.bin", "bytes"],
  ]);
});

test("ZipBuilder.addDirectory keeps nested, hidden and empty folders", async () => {
  const dir = makeTmpDir();
  writeFile(dir, "tree/top.txt", "top");
  writeFile(dir, "tree/.hidden", "hidden");
  writeFile(dir, "tree/nested/deep.txt", "deep");
  fs.mkdirSync(path.join(dir, "tree/empty"));
  const zipPath = path.join(dir, "out.zip");
  const zipper = new ZipBuilder(zipPath);
  zipper.addDirectory(path.join(dir, "tree"), "dest");
  await zipper.finalize();

  const entries = (await readZip(zipPath)).sort(([left], [right]) => (left < right ? -1 : 1));
  assert.deepStrictEqual(entries, [
    ["dest/.hidden", "hidden"],
    ["dest/empty/", ""],
    ["dest/nested/", ""],
    ["dest/nested/deep.txt", "deep"],
    ["dest/top.txt", "top"],
  ]);
});

test("ZipBuilder with nothing added still writes a readable archive", async () => {
  const zipPath = path.join(makeTmpDir(), "out.zip");
  await new ZipBuilder(zipPath).finalize();
  assert.deepStrictEqual(await readZip(zipPath), []);
});

test("ZipBuilder refuses missing sources and any use after finalize", async () => {
  const dir = makeTmpDir();
  const source = writeFile(dir, "a.txt", "a");
  const zipper = new ZipBuilder(path.join(dir, "out.zip"));
  assert.throws(() => zipper.addFile(path.join(dir, "missing.txt")), /File not found/);
  assert.throws(() => zipper.addDirectory(path.join(dir, "missing")), /Directory not found/);
  await zipper.finalize();
  assert.throws(() => zipper.addFile(source), /after finalize/);
  assert.throws(() => zipper.addDirectory(dir), /after finalize/);
  assert.throws(() => zipper.addContent("a", "a.txt"), /after finalize/);
  await assert.rejects(zipper.finalize(), /already been finalized/);
});

test("ZipBuilder.finalize rejects when a source disappears or the output cannot be written", async () => {
  const dir = makeTmpDir();
  const source = writeFile(dir, "a.txt", "a");
  const vanished = new ZipBuilder(path.join(dir, "out.zip"));
  vanished.addFile(source);
  fs.rmSync(source);
  await assert.rejects(vanished.finalize(), { code: "ENOENT" });

  const unwritable = new ZipBuilder(path.join(dir, "no-such-folder", "out.zip"));
  unwritable.addContent("a", "a.txt");
  await assert.rejects(unwritable.finalize(), { code: "ENOENT" });
});
