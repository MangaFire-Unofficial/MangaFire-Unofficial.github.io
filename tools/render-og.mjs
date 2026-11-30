// Renders tools/og.html to og.png at exactly 1200×630.
//
//   node tools/render-og.mjs
//
// Playwright is installed globally on this machine; the browser binary comes
// from ~/.cache/ms-playwright. The output is deterministic: same HTML, same
// bytes, so the social preview can be diffed after a version bump.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";

const require = createRequire("/home/harsha/.local/lib/node_modules/");
const { chromium } = require("playwright");

const here = path.dirname(fileURLToPath(import.meta.url));
const source = path.join(here, "og.html");
const output = path.join(here, "..", "og.png");

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1200, height: 630 },
  deviceScaleFactor: 1,
});
await page.goto(`file://${source}`);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: output });
await browser.close();
console.log(`wrote ${output}`);
