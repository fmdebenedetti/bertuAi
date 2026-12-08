import { chromium, type Page } from "playwright";

import type { PlanAction } from "../planning/planner.ts";
import type { Browser, PageCapture } from "./browser.ts";

export class PlaywrightBrowser implements Browser {
  async perform(actions: readonly PlanAction[]): Promise<PageCapture> {
    const browser = await chromium.launch({ headless: true });

    try {
      const context = await browser.newContext();
      const page = await context.newPage();
      let screenshot: Uint8Array | null = null;

      for (const action of actions) {
        screenshot = await performAction(page, action, screenshot);
      }

      if (!screenshot) {
        throw new Error("Plan did not capture a screenshot");
      }

      return { url: page.url(), screenshot };
    } finally {
      await browser.close();
    }
  }
}

async function performAction(
  page: Page,
  action: PlanAction,
  screenshot: Uint8Array | null,
): Promise<Uint8Array | null> {
  if (action.type === "navigate") {
    await page.goto(action.url, { waitUntil: "load" });
    return screenshot;
  }
  if (action.type === "click") {
    await page.click(action.selector);
    return screenshot;
  }
  if (action.type === "fill") {
    await page.fill(action.selector, action.value);
    return screenshot;
  }

  const bytes = await page.screenshot({ type: "png" });
  return new Uint8Array(bytes);
}
