import { test, expect } from "@playwright/test";

import { OG_IMAGE } from "@/lib/site";

/**
 * Visual coverage for the link-preview card.
 *
 * Compared as the PNG its route serves, so no browser scales or frames it.
 */
test("opengraph image", async ({ request }) => {
  const response = await request.get(OG_IMAGE.url);
  expect(response.ok()).toBe(true);
  expect(response.headers()["content-type"]).toBe("image/png");
  expect(await response.body()).toMatchSnapshot("opengraph-image.png");
});
