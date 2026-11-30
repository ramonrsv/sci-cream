import { describe, it, expect } from "vitest";

import { NAV_ITEMS, NAV_ITEM_LIST, isNavActive } from "./nav";

describe("isNavActive", () => {
  it("marks Home active on the home page alone, though every path starts with its `/`", () => {
    expect(isNavActive("/", NAV_ITEMS.home.href)).toBe(true);
    expect(isNavActive("/calculator", NAV_ITEMS.home.href)).toBe(false);
    expect(isNavActive("/docs/reference/dairy", NAV_ITEMS.home.href)).toBe(false);
  });

  it("marks a section active on its own page and on every page under it", () => {
    expect(isNavActive("/docs", NAV_ITEMS.docs.href)).toBe(true);
    expect(isNavActive("/docs/reference/dairy", NAV_ITEMS.docs.href)).toBe(true);
    expect(isNavActive("/blog", NAV_ITEMS.docs.href)).toBe(false);
  });

  it("marks exactly one item active on each item's own page", () => {
    for (const { href } of NAV_ITEM_LIST) {
      const active = NAV_ITEM_LIST.filter((item) => isNavActive(href, item.href));
      expect(active.map((item) => item.href)).toEqual([href]);
    }
  });
});

describe("NAV_ITEM_LIST", () => {
  it("puts Home first, ahead of the sections", () => {
    expect(NAV_ITEM_LIST.map(({ label }) => label)).toEqual([
      "Home",
      "Calculator",
      "Recipes",
      "Make",
      "Ingredients",
      "Docs",
      "API",
      "Blog",
    ]);
  });
});
