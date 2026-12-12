# Escape the remaining author-controlled paths in PDF and markdown output (#1535, sites 7 and 8)

The two sites deferred from #1569.

## Site 7 — `src/actions/pdf.ts` `<img src="${imageUrl}">`

`loadImage` builds `data:image/${mimeType};base64,…` with `mimeType` taken from the file's last extension, so a readable file named like `evil.png"x` puts a quote into the attribute. Fix: all three `<img>` tags are built by `pdfImageTag` (`src/utils/pdf_html.ts`), which applies `escapeHtml` (from `@mulmocast/deck`, as `actions/html.ts` already does) to the `src`.

The attribute value the browser parses is unchanged for every input (HTML parsing reverses the escape). The bytes are unchanged unless the data URL holds one of `& < > " '`: a local file's base64 and media type never do; an HTTP image whose URL has a query does, because `path.extname` keeps the query in the media type (pre-existing, not changed here), and its `&` becomes `&amp;`, which parses back to `&`.

The same templates put the script's `lang` into `<html lang="…">` and its `title` into `<title>`, both unescaped. `pdfDocumentHead` (same file) escapes both; ordinary language codes and titles are unchanged, and a title shows the same text since `<title>` content is never markup.

## Site 8 — `src/actions/markdown.ts` `![Beat N](${imagePath})`

CommonMark reads a bare destination up to whitespace, a control character or an unbalanced `)`; one starting with `<` is read as the pointy form; and a backslash before ASCII punctuation is consumed as an escape (a Windows path `dir\#x.png` loses its separator). Such a path breaks the image link (a path with a space never rendered at all). `escapeHtml` is the wrong rule here (`&amp;` is a different URL). Fix: `markdownLinkDestination` in `src/utils/html_escape.ts` writes such a path in the `<…>` form, with `\`, `<`, `>` backslash-escaped and line endings percent-encoded (the pointy form cannot hold them). A trailing backslash triggers it too, since the closing `)` would consume it. Interior `<` / `>` are allowed in a bare destination and do not trigger it. NUL is not covered: CommonMark replaces it and no file name can contain it.

Output is unchanged for every other path.

## Not changed

`formatTextAsParagraphs` in `pdf.ts` puts narration into the page unescaped. Escaping it would change what a script that writes markup in its text gets, so it is left out of this side-effect-free change.

## Tests

`test/actions/test_html_escaping.ts`: `markdown()` writes a breaking path in the pointy form and an ordinary one unchanged; `pdf.ts` has no hand-built `<img>`, uses `pdfImageTag` on every page type and `pdfDocumentHead` for `lang`/`title`.

`test/utils/test_html_escape.ts`: ordinary paths unchanged; breaking paths rewritten and read back by `marked` as the original path; bare breaking paths shown to fail in `marked`; `pdfImageTag` writes data URLs over every base64 character unchanged, removes a quote from a hostile media type, and keeps an HTTP query parsing back to the same value; `pdfDocumentHead` leaves ordinary values unchanged and neutralizes hostile ones.
