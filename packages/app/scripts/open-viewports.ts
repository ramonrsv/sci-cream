/**
 * Open a headed Chromium window on a page at each viewport the visual tests capture, touch input
 * included, each titled with its viewport's name. Closing the browser ends the script.
 *
 * Usage: `pnpm open:viewports [path]`, `/calculator` by default, against a running dev server.
 */

import { chromium } from "@playwright/test";

import { VIEWPORTS } from "@/__tests__/visual/assets";

const url = `http://localhost:${process.env.PORT ?? "3000"}${process.argv[2] ?? "/calculator"}`;
const browser = await chromium.launch({ headless: false });

for (const { name, viewport, hasTouch } of VIEWPORTS) {
  const context = await browser.newContext({ viewport, hasTouch });
  const page = await context.newPage();
  await page.goto(url);
  await page.evaluate((title) => (document.title = title), name);
}

browser.on("disconnected", () => process.exit(0));
