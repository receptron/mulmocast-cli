import fs from "fs";
import path from "path";
import { pipeline } from "stream/promises";
import { ZipFile } from "yazl";

// DOS timestamps, because yazl's default format crashes on a file dated before 1970.
const ZIP_OPTIONS = { compressionLevel: 9, forceDosTimestamp: true };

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
  private files: { filePath: string; nameInZip: string }[] = [];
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
    const zip = new ZipFile();
    this.files.forEach(({ filePath, nameInZip }) => zip.addFile(filePath, nameInZip, ZIP_OPTIONS));
    zip.end();

    const sourceFailed = new AbortController();
    zip.on("error", (err: Error) => sourceFailed.abort(err));
    try {
      await pipeline(zip.outputStream, fs.createWriteStream(this.outputPath), { signal: sourceFailed.signal });
    } catch (err) {
      throw sourceFailed.signal.aborted ? sourceFailed.signal.reason : err;
    }
    return this.outputPath;
  }

  /**
   * Get the output file path
   */
  getOutputPath(): string {
    return this.outputPath;
  }
}
