import fs from "fs";
import path from "path";
import { pipeline } from "stream/promises";
import { ZipFile } from "yazl";

const ZIP_OPTIONS = { compressionLevel: 9 };
const REGULAR_FILE_MODE = 0o100644;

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
  private zip = new ZipFile();
  private written: Promise<void>;
  private outputPath: string;
  private finalized = false;

  constructor(outputPath: string) {
    this.outputPath = outputPath;
    const output = fs.createWriteStream(outputPath);
    this.written = new Promise((resolve, reject) => {
      this.zip.on("error", (err: Error) => {
        reject(err);
        output.destroy();
      });
      pipeline(this.zip.outputStream, output).then(resolve, reject);
    });
    // finalize() reports the failure; without this, one that comes earlier would end the process.
    this.written.catch(() => {});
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

    this.zip.addFile(filePath, nameInZip ?? path.basename(filePath), ZIP_OPTIONS);
  }

  /**
   * Add multiple files to the archive
   * @param files - Array of file paths or objects with path and name
   */
  addFiles(files: Array<string | { path: string; name?: string }>): void {
    files.forEach((file) => {
      if (typeof file === "string") {
        this.addFile(file);
      } else {
        this.addFile(file.path, file.name);
      }
    });
  }

  /**
   * Add a directory to the archive
   * @param dirPath - Path to the directory to add
   * @param destPath - Optional destination path inside the ZIP
   */
  addDirectory(dirPath: string, destPath?: string): void {
    if (this.finalized) {
      throw new Error("Cannot add directory after finalize() has been called");
    }

    if (!fs.existsSync(dirPath)) {
      throw new Error(`Directory not found: ${dirPath}`);
    }

    const dest = destPath ?? path.basename(dirPath);
    fs.readdirSync(dirPath, { recursive: true, encoding: "utf8" }).forEach((relativePath) => {
      const source = path.join(dirPath, relativePath);
      const stats = fs.statSync(source);
      const nameInZip = path.posix.join(dest, relativePath.split(path.sep).join("/"));
      if (stats.isDirectory()) {
        this.zip.addEmptyDirectory(nameInZip, { mtime: stats.mtime, mode: stats.mode });
      } else {
        this.zip.addFile(source, nameInZip, ZIP_OPTIONS);
      }
    });
  }

  /**
   * Add content from a string or buffer
   * @param content - String or Buffer content
   * @param nameInZip - Name for the file inside the ZIP
   */
  addContent(content: string | Buffer, nameInZip: string): void {
    if (this.finalized) {
      throw new Error("Cannot add content after finalize() has been called");
    }

    this.zip.addBuffer(Buffer.from(content), nameInZip, { ...ZIP_OPTIONS, mode: REGULAR_FILE_MODE });
  }

  /**
   * Finalize the archive and return a promise that resolves when complete
   * @returns Promise that resolves with the output file path
   */
  async finalize(): Promise<string> {
    if (this.finalized) {
      throw new Error("Archive has already been finalized");
    }

    this.finalized = true;
    this.zip.end();
    await this.written;
    return this.outputPath;
  }

  /**
   * Get the output file path
   */
  getOutputPath(): string {
    return this.outputPath;
  }
}
