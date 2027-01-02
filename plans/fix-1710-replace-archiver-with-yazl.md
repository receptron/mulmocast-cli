# Replace archiver with yazl (#1710)

`archiver` brings `readdir-glob` and `minimatch` to npm users, where this repository's `resolutions` do not apply.

- `src/utils/zip.ts`: keep `addFile`, `finalize` and `getOutputPath`, and build the archive with `yazl`.
- Remove `addFiles`, `addDirectory` and `addContent`: nothing calls them and the package does not export the class.
- Open the output in `finalize`, so a build that is given up leaves nothing open.
- Verify by building from the same files with the old and the new `ZipBuilder` and comparing entry names, order, contents, modes and compression.
