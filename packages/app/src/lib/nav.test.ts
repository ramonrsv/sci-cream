import { describe, it, expect } from "vitest";

import { NAV_ITEMS, NAV_ITEM_LIST, isNavActive } from "./nav";

describe("isNavActive", () => {
  it("marks Home active on the home page alone, though every path starts with its `/`", () => {
    expect(isNavActive("/", NAV_ITEMS.home)).toBe(true);
    expect(isNavActive("/calculator", NAV_ITEMS.home)).toBe(false);
    expect(isNavActive("/docs/reference/dairy", NAV_ITEMS.home)).toBe(false);
  });

  it("marks a section active on its own page and on every page under it", () => {
    expect(isNavActive("/docs", NAV_ITEMS.docs)).toBe(true);
    expect(isNavActive("/docs/reference/dairy", NAV_ITEMS.docs)).toBe(true);
    expect(isNavActive("/blog", NAV_ITEMS.docs)).toBe(false);
  });

  it("marks API active on every page of the API docs, though its link names the crate's", () => {
    expect(isNavActive("/rustdoc/sci_cream/index.html", NAV_ITEMS.api)).toBe(true);
    expect(isNavActive("/rustdoc/sci_cream/recipe/struct.Recipe.html", NAV_ITEMS.api)).toBe(true);
    expect(isNavActive("/docs/reference/dairy", NAV_ITEMS.api)).toBe(false);
  });

  it("marks exactly one item active on each item's own page", () => {
    for (const { href } of NAV_ITEM_LIST) {
      const active = NAV_ITEM_LIST.filter((item) => isNavActive(href, item));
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
