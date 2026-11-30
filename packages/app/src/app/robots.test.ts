import { describe, it, expect } from "vitest";

import robots from "./robots";

describe("robots", () => {
  it("keeps crawlers out of the API alone, so they can read each page's noindex", () => {
    expect(robots().rules).toEqual({ userAgent: "*", disallow: "/api/" });
  });

  it("points crawlers at the sitemap", () => {
    expect(robots().sitemap).toBe("https://www.sci-cream.ca/sitemap.xml");
  });
});
