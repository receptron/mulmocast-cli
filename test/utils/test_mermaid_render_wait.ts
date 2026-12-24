import test, { after, before } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import puppeteer, { type Browser } from "puppeteer";
import { renderHTMLToImage } from "../../src/utils/html_render.js";
import { areMermaidDiagramsDrawn } from "../../src/utils/mermaid_render_wait.js";

// The markup each major leaves behind, reproduced offline: the real library comes from a CDN.
const DRAWN_BY_12 = '<div class="mermaid" data-processed="true"><svg class="flowchart"></svg></div>';
const DRAWN_BY_13 = '<div class="mermaid" data-processed="true"><svg class="mermaid mermaid-flowchart"></svg></div>';
const NOT_DRAWN = '<div class="mermaid">graph LR; A--&gt;B</div>';

const cases: { name: string; body: string; expected: boolean }[] = [
  { name: "no diagram on the page", body: "<p>text</p>", expected: true },
  { name: "drawn by mermaid 12", body: DRAWN_BY_12, expected: true },
  { name: "drawn by mermaid 13", body: DRAWN_BY_13, expected: true },
  { name: "several diagrams, all drawn", body: DRAWN_BY_13 + DRAWN_BY_13, expected: true },
  { name: "a node inside the drawing has the class", body: '<div class="mermaid"><svg><g class="node mermaid"></g></svg></div>', expected: true },
  { name: "not drawn yet", body: NOT_DRAWN, expected: false },
  { name: "empty container", body: '<div class="mermaid"></div>', expected: false },
  { name: "container that is not a div", body: '<pre class="mermaid">graph LR</pre>', expected: false },
  { name: "one of two still missing", body: DRAWN_BY_13 + NOT_DRAWN, expected: false },
  { name: "an unrelated svg outside the container", body: `<svg></svg>${NOT_DRAWN}`, expected: false },
];

let browser: Browser;
before(async () => {
  browser = await puppeteer.launch({ args: process.env.CI === "true" ? ["--no-sandbox"] : [] });
});
after(() => browser?.close());

cases.forEach(({ name, body, expected }) => {
  test(`areMermaidDiagramsDrawn: ${name}`, async () => {
    const page = await browser.newPage();
    try {
      await page.setContent(body);
      assert.strictEqual(await page.evaluate(areMermaidDiagramsDrawn), expected);
    } finally {
      await page.close();
    }
  });
});

test("renderHTMLToImage finishes on a diagram drawn by mermaid 13", async () => {
  const outputDir = fs.mkdtempSync(path.join(os.tmpdir(), "mulmocast_mermaid_wait_"));
  const imagePath = path.join(outputDir, "diagram.png");
  try {
    await renderHTMLToImage(`<html><body><script>window.mermaid = {};</script>${DRAWN_BY_13}</body></html>`, imagePath, 320, 180, true);
    assert.ok(fs.statSync(imagePath).size > 0);
  } finally {
    fs.rmSync(outputDir, { recursive: true, force: true });
  }
});
