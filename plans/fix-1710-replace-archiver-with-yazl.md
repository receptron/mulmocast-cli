# Replace archiver with yazl (#1710)

`archiver` brings `readdir-glob` and `minimatch` to npm users, where this repository's `resolutions` do not apply.

- `src/utils/zip.ts`: keep the `ZipBuilder` API, build the archive with `yazl`.
- `addDirectory`: `yazl` has no directory walk, so list the folder with `fs.readdirSync(recursive)`.
- `addContent`: pass the file mode, because `yazl`'s default differs from `archiver`'s.
- Verify by building the same folders with the old and the new `ZipBuilder` and comparing entry names, contents, modes and compression.
