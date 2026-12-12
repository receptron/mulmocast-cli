/**
 * Escaping for JSON embedded in an inline script. Pure — no Node, no filesystem — because the
 * Node render path and the browser fragment path embed the same values and must neutralize
 * them the same way.
 *
 * HTML text and attributes are handled by escapeHtml from @mulmocast/deck; this module covers
 * the contexts that helper does not: inline scripts, CSS strings and markdown link destinations.
 *
 * The lookup goes through a Map rather than an object literal so a value naming an
 * Object.prototype member cannot resolve through the prototype chain.
 */

// JSON.stringify emits these only from inside string literals, so replacing them with their
// \u escapes leaves the parsed value identical while stopping `</script>` from terminating the
// block the JSON is embedded in. U+2028 / U+2029 are valid JSON output but were line
// terminators in JavaScript source before ES2019.
const SCRIPT_JSON_ESCAPES = new Map([
  ["<", "\\u003c"],
  [">", "\\u003e"],
  ["&", "\\u0026"],
  ["\u2028", "\\u2028"],
  ["\u2029", "\\u2029"],
]);

/** Neutralize the output of JSON.stringify for embedding inside an inline `<script>`. */
export const escapeJsonForScript = (json: string): string => json.replace(/[<>&\u2028\u2029]/g, (character) => SCRIPT_JSON_ESCAPES.get(character) ?? character);

// A CSS string ends at the first unescaped quote of the kind that opened it, and a raw
// newline ends the declaration outright, so a value carrying either escapes the string it
// was placed in. Backslash is what CSS defines for both; a line break becomes its hex escape
// with the terminating space CSS requires. Both quote characters are escaped so a caller may
// use either, and every other character — including the base64 body of a data URL — is left
// exactly as it was.
const CSS_STRING_ESCAPES = new Map([
  ["\\", "\\\\"],
  ["'", "\\'"],
  ['"', '\\"'],
  ["\n", "\\a "],
  ["\r", "\\d "],
  ["\f", "\\c "],
]);

/** Neutralize a value placed inside a quoted CSS string, such as the argument of `url()`. */
export const escapeCssString = (value: string): string => value.replace(/[\\'"\n\r\f]/g, (character) => CSS_STRING_ESCAPES.get(character) ?? character);

// A <style> element holds raw text: nothing inside it is parsed as markup except the closing
// tag, so `</style` is the only sequence that can end it. Neutralizing just that keeps
// author-supplied CSS working, which escaping the whole string would not. `\3c ` is the CSS
// escape for `<`, and the matched text is carried through unchanged so a `</STYLE>` written
// inside a CSS string keeps its casing as well as its value.
export const neutralizeStyleTerminator = (css: string): string => css.replace(/<\/style/gi, (terminator) => `\\3c ${terminator.slice(1)}`);

// CommonMark reads a bare markdown link destination up to whitespace, a control character or
// an unbalanced `)`; one starting with `<` is read as the pointy form; and a backslash before
// ASCII punctuation is consumed as an escape (a Windows path `dir\#x.png` loses its separator),
// as is a trailing one by the `)` that closes the link.
// Such a path is written in the `<…>` form instead, where `\`, `<` and `>` are made literal with
// a backslash and line endings, which that form cannot hold, are percent-encoded. Every other
// path is returned unchanged, so ordinary output stays byte-for-byte what it was. Interior `<`
// and `>` are allowed in a bare destination and do not trigger the rewrite.
const MARKDOWN_DESTINATION_BREAKERS = /\s|[()]|^<|\\[!-/:-@[-`{-~]|\\$/;
const MARKDOWN_POINTY_ESCAPES = /[\\<>]/g;
const LINE_ENDING_ENCODINGS = new Map([
  ["\n", "%0A"],
  ["\r", "%0D"],
]);
const ASCII_DELETE = 0x7f;
const FIRST_PRINTABLE_ASCII = 0x20;

const hasControlCharacter = (value: string): boolean =>
  Array.from(value).some((character) => {
    const code = character.charCodeAt(0);
    return code < FIRST_PRINTABLE_ASCII || code === ASCII_DELETE;
  });

const pointyDestination = (destination: string): string =>
  `<${destination.replace(MARKDOWN_POINTY_ESCAPES, "\\$&").replace(/[\n\r]/g, (lineEnding) => LINE_ENDING_ENCODINGS.get(lineEnding) ?? lineEnding)}>`;

/** Make a file path safe as the destination of a markdown link or image, `![alt](here)`. */
export const markdownLinkDestination = (destination: string): string =>
  MARKDOWN_DESTINATION_BREAKERS.test(destination) || hasControlCharacter(destination) ? pointyDestination(destination) : destination;
