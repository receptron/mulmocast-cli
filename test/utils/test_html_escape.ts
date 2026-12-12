import test from "node:test";
import assert from "node:assert";
import { marked } from "marked";
import { pdfDocumentHead, pdfImageTag } from "../../src/utils/pdf_html.js";
import { escapeCssString, escapeJsonForScript, markdownLinkDestination, neutralizeStyleTerminator } from "../../src/utils/html_escape.js";
import { cssUnescape } from "../css_unescape.js";

const LINE_SEPARATOR = " ";
const PARAGRAPH_SEPARATOR = " ";

test("escapeJsonForScript stops JSON from terminating the script that carries it", () => {
  const json = JSON.stringify({ s: "</script><script>alert(1)</script>" });
  const escaped = escapeJsonForScript(json);
  assert.ok(!escaped.includes("</script>"), "no closing script tag may survive");
  assert.ok(!escaped.includes("<"), "no raw angle bracket may survive");
});

// The browser reads this as a JavaScript object literal inside <script>, not as JSON. The
// \uXXXX escape means the same thing in both grammars, and evaluating it here would trip the
// repo's sonarjs/code-eval rule, so the JS reading is verified against a real browser instead.
test("escapeJsonForScript preserves the value a JSON reader sees", () => {
  const values: unknown[] = [
    { s: "</script>" },
    { s: `a & b < c > d` },
    { s: LINE_SEPARATOR + PARAGRAPH_SEPARATOR },
    { nested: { deep: ["<", "&", ">"] } },
    { 予算: "1<2" },
    {},
    [],
  ];
  values.forEach((value) => {
    const json = JSON.stringify(value, null, 2);
    const escaped = escapeJsonForScript(json);
    assert.deepStrictEqual(JSON.parse(escaped), value, "JSON.parse must see the same value");
  });
});

// The whole mapping, not one character at a time: this table was added after a review found
// `&` untested, and a second review then found `>` untested. Only `<` is load-bearing for the
// breakout — the rest are defence in depth — but an incomplete table is how the next one hides.
test("escapeJsonForScript escapes every character it claims, and only those", () => {
  const escapes: [string, string][] = [
    ["<", "\\u003c"],
    [">", "\\u003e"],
    ["&", "\\u0026"],
    ["\u2028", "\\u2028"],
    ["\u2029", "\\u2029"],
  ];
  escapes.forEach(([raw, escaped]) => {
    assert.strictEqual(escapeJsonForScript(JSON.stringify({ s: raw })), `{"s":"${escaped}"}`, `${JSON.stringify(raw)} must become ${escaped}`);
  });

  // The near-miss half: everything JSON.stringify can emit that is NOT in the table survives.
  ["'", '\\"', "/", "\\\\", "a", "日", "\u00a0", "\u200b"].forEach((raw) => {
    const json = JSON.stringify({ s: raw });
    assert.strictEqual(escapeJsonForScript(json), json, `${JSON.stringify(raw)} must pass through`);
  });
});

test("escapeJsonForScript leaves JSON without those characters byte-identical", () => {
  [{ type: "bar", data: { labels: ["東京", "大阪"], datasets: [{ data: [1, 2] }] } }, {}, { n: 0 }].forEach((value) => {
    const json = JSON.stringify(value, null, 2);
    assert.strictEqual(escapeJsonForScript(json), json);
  });
});

test("escapeJsonForScript covers the separators that were line terminators before ES2019", () => {
  const json = JSON.stringify({ s: LINE_SEPARATOR + PARAGRAPH_SEPARATOR });
  const escaped = escapeJsonForScript(json);
  assert.ok(!escaped.includes(LINE_SEPARATOR), "U+2028 must not survive raw");
  assert.ok(!escaped.includes(PARAGRAPH_SEPARATOR), "U+2029 must not survive raw");
});

// A <style> element holds raw text, so `</style` is the ONLY sequence that can end it — no
// entities, no comments, no other spelling. That is why enumerating the bad form is complete
// here, unlike the script case where the value itself has to be neutralized.
test("neutralizeStyleTerminator catches the terminator in every casing and shape", () => {
  ["</style>", "</STYLE>", "</StYlE>", "</style >", "</style\n>", "</style/"].forEach((terminator) => {
    const out = neutralizeStyleTerminator(`h1{color:red}${terminator}<img src=x onerror="pwn()">`);
    assert.ok(!/<\/style/i.test(out), `${JSON.stringify(terminator)} must not survive`);
    assert.ok(out.startsWith("h1{color:red}"), "the author's CSS before it is untouched");
  });
});

test("neutralizeStyleTerminator catches every occurrence, not just the first", () => {
  const out = neutralizeStyleTerminator("a</style>b</STYLE>c");
  assert.strictEqual(out, "a\\3c /style>b\\3c /STYLE>c");
});

// Verified in a browser: the escaped form computes to the value "</style>", so CSS that
// deliberately contains the text keeps working.
test("neutralizeStyleTerminator uses a CSS escape, so the value is preserved", () => {
  assert.strictEqual(neutralizeStyleTerminator('h1::after{content:"</style>"}'), 'h1::after{content:"\\3c /style>"}');
});

// Deliberately broader than the exploitable set. Measured in a browser, injection needs
// `</style` followed by `>`, `/`, or HTML whitespace (space, tab, LF, CR, FF), with a `>`
// closing the end tag before the payload; `</stylex`, VT, NBSP and a trailing `</style` at
// end of input do not inject. Escaping those anyway costs nothing — the CSS escape preserves
// the value — and it removes any dependence on carrying that boundary set exactly right for
// every browser that opens a dump.
test("neutralizeStyleTerminator over-matches on purpose, and the value survives it", () => {
  assert.strictEqual(neutralizeStyleTerminator('a{content:"</stylesheet>"}'), 'a{content:"\\3c /stylesheet>"}');
  assert.strictEqual(neutralizeStyleTerminator("h1{}</style"), "h1{}\\3c /style");
});

test("neutralizeStyleTerminator leaves ordinary CSS byte-identical", () => {
  [
    "",
    "h1 { color: rgb(9, 9, 9); }",
    "body { background-image: url('data:image/png;base64,AAA'); }",
    "/* <style> in a comment is not a terminator */ p { margin: 0 }",
    "@media (max-width: 100px) { .a > .b { content: '<'; } }",
    ".x::before { content: 'style'; }",
  ].forEach((css) => {
    assert.strictEqual(neutralizeStyleTerminator(css), css, `${JSON.stringify(css)} must pass through`);
  });
});

// ─── escapeCssString ───
//
// bg_image_util places a data URL inside `url('...')`. The base64 body cannot carry a quote,
// but the content-type in front of it comes from the remote server's response header — so a
// hostile host is what reaches this, not a hostile author.

const ATTACK_URL = "data:image/png;') ;} body{display:none} .x{background:url('x";

test("escapeCssString keeps a value from ending the CSS string it is placed in", () => {
  const escaped = escapeCssString(ATTACK_URL);
  assert.ok(/[';}]/.test(ATTACK_URL), "the fixture is hostile to begin with");
  assert.ok(!/(^|[^\\])'/.test(escaped), "no quote survives without a backslash in front of it");
  assert.ok(escaped.includes("body{display:none}"), "the rest of the value is carried through, not stripped");
});

test("escapeCssString escapes both quote characters, so either may open the string", () => {
  assert.strictEqual(escapeCssString(`a'b"c`), `a\\'b\\"c`);
});

test("escapeCssString escapes a backslash before anything else, so an escape cannot be forged", () => {
  // Without this order, \' would arrive as a literal backslash followed by a live quote.
  assert.strictEqual(escapeCssString("a\\'b"), "a\\\\\\'b");
});

test("escapeCssString turns a line break into the hex escape CSS needs, with its terminator", () => {
  assert.strictEqual(escapeCssString("a\nb"), "a\\a b");
  assert.strictEqual(escapeCssString("a\rb"), "a\\d b");
  assert.strictEqual(escapeCssString("a\fb"), "a\\c b");
});

test("escapeCssString leaves an ordinary data URL byte for byte", () => {
  const url = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
  assert.strictEqual(escapeCssString(url), url);
});

test("escapeCssString leaves every other character alone", () => {
  const ordinary = "https://example.com/a-b_c.png?x=1&y=2#z <>&";
  assert.strictEqual(escapeCssString(ordinary), ordinary);
});

/**
 * A quoted Content-Type parameter is valid and non-hostile — `image/svg+xml;charset="utf-8"`
 * is what a server may legitimately send — and it does NOT survive byte for byte, because the
 * quote is exactly what has to be escaped. What survives is the value a CSS parser reads back,
 * which is the property that matters and the one this pins. Raised by Codex in round 2 against
 * a byte-for-byte claim that was true only of unquoted types.
 */

test("a quoted content-type parameter changes bytes but not the URL CSS reads back", () => {
  const url = 'data:image/svg+xml;charset="utf-8";base64,PHN2Zy8+';
  const escaped = escapeCssString(url);
  assert.notStrictEqual(escaped, url, "the quote must be escaped — that is the whole point");
  assert.strictEqual(cssUnescape(escaped), url, "and the value survives the round trip");
});

test("the escapes this helper writes all round-trip", () => {
  ["a'b", 'a"b', "a\\b", "a\nb", "a\rb", "a\fb", "'\"\\\n"].forEach((value) => {
    assert.strictEqual(cssUnescape(escapeCssString(value)), value, JSON.stringify(value));
  });
});

// marked is the ground truth here: it reads the destination the way a markdown renderer does
// and reports the path the image would load, percent-encoded.
const renderedImageSrc = (markdown: string): string | undefined => {
  const match = /<img src="([^"]*)"/.exec(marked.parseInline(markdown, { async: false }));
  return match ? decodeURI(match[1]) : undefined;
};

const ORDINARY_PATHS = [
  "images/beat_1.png",
  "../out/images/0p.png",
  "a-b_c.d.png",
  "images/日本語.png",
  "images\\win\\0p.png",
  "x.png",
  "images/<b>.png",
  "a>b.png",
];
const BREAKING_PATHS = [
  "my file.png",
  "images/a (1).png",
  "images/a(1.png",
  "images/a)1.png",
  "<lead.png",
  "tab\tname.png",
  "dir\\(1).png",
  "a > b.png",
  "../My Deck (final)/0p.png",
  "dir\\#name.png",
  "win\\_x.png",
  "a\nb.png",
  "a\r\nb.png",
  "ctl\u0001.png",
  "del\u007f.png",
  "trailing\\",
];

test("markdownLinkDestination leaves an ordinary path exactly as it was", () => {
  ORDINARY_PATHS.forEach((path) => assert.strictEqual(markdownLinkDestination(path), path, path));
});

test("markdownLinkDestination makes a breaking path load the same file", () => {
  BREAKING_PATHS.forEach((path) => {
    const destination = markdownLinkDestination(path);
    assert.notStrictEqual(destination, path, `${path} must be rewritten`);
    assert.strictEqual(renderedImageSrc(`![Beat 1](${destination})`), path, path);
  });
});

test("markdownLinkDestination output is read back as the original for every path", () => {
  [...ORDINARY_PATHS, ...BREAKING_PATHS].forEach((path) => assert.strictEqual(renderedImageSrc(`![Beat 1](${markdownLinkDestination(path)})`), path, path));
});

test("a breaking path written bare does not render as the intended image", () => {
  ["my file.png", "images/a)1.png", "<lead.png", "dir\\#name.png", "a\nb.png", "trailing\\"].forEach((path) =>
    assert.notStrictEqual(renderedImageSrc(`![Beat 1](${path})`), path, path),
  );
});

test("pdfImageTag writes an ordinary data URL unchanged and neutralizes a quote in its media type", () => {
  const bytes = Buffer.from(Array.from({ length: 256 }, (_, index) => index));
  ["png", "jpeg", "webp", "gif", "svg+xml"].forEach((mimeType) => {
    const dataUrl = `data:image/${mimeType};base64,${bytes.toString("base64")}`;
    assert.strictEqual(pdfImageTag(dataUrl), `<img src="${dataUrl}" alt="">`, mimeType);
  });
  const tag = pdfImageTag(`data:image/png"onerror="alert(1);base64,AAAA`);
  assert.ok(!tag.includes('"onerror'), "a quote must not survive into the src attribute");
  assert.match(tag, /^<img src="[^"]*" alt="">$/);
});

test("pdfImageTag keeps an HTTP image's query in the attribute value the browser reads", () => {
  // path.extname keeps a URL's query, so it reaches the media type; escaped, it parses back the same.
  const dataUrl = "data:image/png?x=1&y=2;base64,AAAA";
  const tag = pdfImageTag(dataUrl);
  assert.strictEqual(tag, '<img src="data:image/png?x=1&amp;y=2;base64,AAAA" alt="">');
  assert.strictEqual(tag.replace(/&amp;/g, "&"), `<img src="${dataUrl}" alt="">`);
});

test("pdfDocumentHead leaves ordinary languages and titles unchanged", () => {
  ["en", "ja", "zh-TW", "pt-BR"].forEach((lang) => assert.strictEqual(pdfDocumentHead(lang, "My Deck").lang, lang));
  assert.deepStrictEqual(pdfDocumentHead("en", "MulmoCast PDF"), { lang: "en", title: "MulmoCast PDF" });
});

test("pdfDocumentHead keeps a hostile language inside its attribute and a title inside <title>", () => {
  const head = pdfDocumentHead('en" onload="alert(1)', "</title><script>alert(1)</script>");
  assert.ok(!head.lang.includes('"'), head.lang);
  assert.ok(!head.title.includes("<"), head.title);
});
