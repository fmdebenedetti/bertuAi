import assert from "node:assert/strict";
import path from "node:path";
import { describe, it } from "node:test";
import { pathToFileURL } from "node:url";

import { PlaywrightBrowser } from "../src/browser/playwright-browser.ts";

const fixtureUrl = pathToFileURL(
  path.join(import.meta.dirname, "fixtures", "page.html"),
).href;

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47] as const;

describe("PlaywrightBrowser", () => {
  it(
    "captures a png screenshot of a local page",
    { timeout: 30_000 },
    async () => {
      const browser = new PlaywrightBrowser();

      const capture = await browser.perform([
        { type: "navigate", url: fixtureUrl },
        { type: "capture" },
      ]);

      assert.ok(capture.url.includes("page.html"));
      assert.ok(capture.screenshot.byteLength > 100);
      assert.deepEqual(
        Array.from(capture.screenshot.subarray(0, 4)),
        PNG_SIGNATURE,
      );
    },
  );

  it(
    "fills and clicks before the screenshot",
    { timeout: 30_000 },
    async () => {
      const browser = new PlaywrightBrowser();

      const capture = await browser.perform([
        { type: "navigate", url: fixtureUrl },
        { type: "fill", selector: "[name=name]", value: "Ada" },
        { type: "click", selector: "#go" },
        { type: "capture" },
      ]);

      assert.match(capture.url, /ready=Ada/);
      assert.deepEqual(
        Array.from(capture.screenshot.subarray(0, 4)),
        PNG_SIGNATURE,
      );
    },
  );
});
