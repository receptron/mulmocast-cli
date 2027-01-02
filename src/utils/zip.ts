import fs from "fs";
import path from "path";
import { pipeline } from "stream/promises";
import { ZipFile } from "yazl";

// DOS timestamps, because yazl's default format crashes on a file dated before 1970.
const ZIP_OPTIONS = { compressionLevel: 9, forceDosTimestamp: true };

interface SourceFile {
  filePath: string;
  nameInZip: string;
}

const readSource = async (file: SourceFile) => {
  const stats = await fs.promises.stat(file.filePath);
  if (!stats.isFile()) {
    throw new Error(`Not a file: ${file.filePath}`);
  }
  return { ...file, stats };
};

const writeZip = async (sources: Awaited<ReturnType<typeof readSource>>[], outputPath: string) => {
  const zip = new ZipFile();
  const failure = new AbortController();
  const fail = (err: Error) => failure.abort(err);
  zip.on("error", fail);

  // yazl never closes a reader when the archive fails, so this keeps hold of the open one.
  let reader: fs.ReadStream | undefined;
  try {
    sources.forEach(({ filePath, nameInZip, stats: { size, mtime, mode } }) => {
      zip.addReadStreamLazy(nameInZip, { ...ZIP_OPTIONS, size, mtime, mode }, (callback) => {
        reader = fs.createReadStream(filePath).on("error", fail);
        callback(null, reader);
      });
    });
    zip.end();
    await pipeline(zip.outputStream, fs.createWriteStream(outputPath), { signal: failure.signal });
  } catch (err) {
    throw failure.signal.aborted ? failure.signal.reason : err;
  } finally {
    reader?.destroy();
  }
};

/**
 * Promise-based ZIP archive builder
 *
 * @example
 * const zipper = new ZipBuilder("output.zip");
 * zipper.addFile("file1.txt", "renamed.txt");
 * zipper.addFile("file2.txt");
 * await zipper.finalize();
 */
export class ZipBuilder {
  private files: SourceFile[] = [];
  private outputPath: string;
  private finalized = false;

  constructor(outputPath: string) {
    this.outputPath = outputPath;
  }

  /**
   * Add a file to the archive
   * @param filePath - Path to the file to add
   * @param nameInZip - Optional name for the file inside the ZIP (defaults to basename)
   */
  addFile(filePath: string, nameInZip?: string): void {
    if (this.finalized) {
      throw new Error("Cannot add files after finalize() has been called");
    }

    if (!fs.existsSync(filePath)) {
      throw new Error(`File not found: ${filePath}`);
    }

    this.files.push({ filePath, nameInZip: nameInZip ?? path.basename(filePath) });
  }

  /**
   * Write the archive and return a promise that resolves when complete
   * @returns Promise that resolves with the output file path
   */
  async finalize(): Promise<string> {
    if (this.finalized) {
      throw new Error("Archive has already been finalized");
    }

    this.finalized = true;
    const sources = await Promise.all(this.files.map(readSource));
    await writeZip(sources, this.outputPath);
    return this.outputPath;
  }

  /**
   * Get the output file path
   */
  getOutputPath(): string {
    return this.outputPath;
  }
}
