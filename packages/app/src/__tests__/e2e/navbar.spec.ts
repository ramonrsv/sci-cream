import { test, expect } from "@playwright/test";

import { goToPageAndWaitFor } from "@/__tests__/e2e/util";

/** The shell on each side of the `md` breakpoint, 768px: the drawer hidden, or the icon rail. */
const LAYOUTS = [
  { layout: "mobile", width: 767, sidebarWidth: "0px", titleMargin: "0px" },
  { layout: "desktop", width: 768, sidebarWidth: "72px", titleMargin: "16px" },
];

test.describe("Navbar breakpoint", () => {
  for (const { layout, width, sidebarWidth, titleMargin } of LAYOUTS) {
    test(`uses the ${layout} layout at ${width}px wide`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await goToPageAndWaitFor(page, "/");

      // The width comes from CSS and the margin from `useIsNarrow`, which have to switch together
      await expect(page.locator("#sidebar")).toHaveCSS("width", sidebarWidth);
      await expect(page.locator("#header h1")).toHaveCSS("margin-left", titleMargin);
    });
  }
});
