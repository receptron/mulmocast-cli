# Escape the remaining author-controlled paths in PDF and markdown output (#1535, sites 7 and 8)

The two sites deferred from #1569.

## Site 7 — `src/actions/pdf.ts` `<img src="${imageUrl}">`

`loadImage` builds `data:image/${mimeType};base64,…` with `mimeType` taken from the file's last extension, so a readable file named like `evil.png"x` puts a quote into the attribute. Fix: `escapeHtml` (from `@mulmocast/deck`, as `actions/html.ts` already does) on the `src` of all three `<img>` tags.

Output is unchanged for real files: base64 and an ordinary media type contain none of `& < > " '`.

## Site 8 — `src/actions/markdown.ts` `![Beat N](${imagePath})`

A bare markdown destination ends at whitespace or an unbalanced `)`, and one starting with `<` is read as the pointy form, so such a path breaks the image link (a path with a space never rendered at all). `escapeHtml` is the wrong rule here (`&amp;` is a different URL). Fix: `markdownLinkDestination` in `src/utils/html_escape.ts` — CommonMark's `<…>` form, with `\`, `<`, `>` backslash-escaped inside it, used **only** when the path needs it.

Output is unchanged for every other path.

## Not changed

`formatTextAsParagraphs` in `pdf.ts` puts narration into the page unescaped. Escaping it would change what a script that writes markup in its text gets, so it is left out of this side-effect-free change.

## Tests

`test/utils/test_html_escape.ts`: ordinary paths unchanged; breaking paths rewritten and read back by `marked` as the original path; bare breaking paths shown to fail in `marked`; `escapeHtml` is the identity on data URLs over every base64 character and removes a quote from a hostile media type.
