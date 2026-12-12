import test from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";

// The retry and the timeout only help if every render reaches them, so this pins the production
// call sites by reading the source: a new launch or screenshot that skips them fails here.
const SRC_DIR = path.resolve(import.meta.dirname, "../../src");

const sourceFiles = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(fullPath);
    return entry.name.endsWith(".ts") ? [fullPath] : [];
  });

const PAREN_DEPTH_CHANGE = new Map([
  ["(", 1],
  [")", -1],
]);

// The text of a call from its name through the parenthesis that closes it.
const callText = (source: string, start: number): string => {
  const open = source.indexOf("(", start);
  const close = Array.from(source.slice(open)).reduce<{ depth: number; end: number }>(
    (state, character, offset) => {
      if (state.end >= 0) return state;
      const depth = state.depth + (PAREN_DEPTH_CHANGE.get(character) ?? 0);
      return { depth, end: depth === 0 ? open + offset : -1 };
    },
    { depth: 0, end: -1 },
  ).end;
  return source.slice(start, close + 1);
};

const REGEXP_SPECIAL_CHARACTERS = /[.*+?^${}()|[\]\\]/g;
const escapeRegExp = (literal: string): string => literal.replace(REGEXP_SPECIAL_CHARACTERS, "\\$&");

const callSites = (needle: string) =>
  sourceFiles(SRC_DIR).flatMap((file) => {
    const source = fs.readFileSync(file, "utf8");
    return [...source.matchAll(new RegExp(escapeRegExp(needle), "g"))].map((match) => ({
      file: path.relative(SRC_DIR, file).split(path.sep).join("/"),
      call: callText(source, match.index),
    }));
  });

test("every puppeteer.launch in src passes protocolTimeout", () => {
  const launches = callSites("puppeteer.launch(");
  assert.ok(launches.length > 0, "the scan must find the launch sites");
  launches.forEach(({ file, call }) => assert.match(call, /protocolTimeout:/, `${file}: ${call}`));
});

test("page.screenshot is called only inside the timeout-retry wrapper", () => {
  const screenshots = callSites(".screenshot(").map(({ file, call }) => `${file}: ${call}`);
  assert.deepStrictEqual(screenshots, ["utils/html_render.ts: .screenshot(options)"]);
});

test("callText stops at the parenthesis that closes the call", () => {
  assert.strictEqual(callText("x = f({ a: g(1), b: (2) }); rest()", 4), "f({ a: g(1), b: (2) })");
});
