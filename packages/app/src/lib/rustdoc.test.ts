import { describe, expect, it } from "vitest";

import { RUSTDOC_DOCS_PAGE, referenceUrlOf, rustdocFileOf, rustdocRouteOf } from "@/lib/rustdoc";

describe("rustdocFileOf", () => {
  it("names the file a route's page is, under /rustdoc-files/", () => {
    expect(rustdocFileOf("/rustdoc/sci_cream/recipe/struct.Recipe.html")).toBe(
      "/rustdoc-files/sci_cream/recipe/struct.Recipe.html",
    );
  });

  it("throws for a path outside the API docs", () => {
    expect(() => rustdocFileOf("/docs/reference")).toThrow(
      "Not a route of the API docs: /docs/reference",
    );
  });
});

describe("rustdocRouteOf", () => {
  it("names the route showing a file, keeping its hash", () => {
    const location = {
      pathname: "/rustdoc-files/sci_cream/recipe/struct.Recipe.html",
      hash: "#method.new",
    };
    expect(rustdocRouteOf(location)).toBe(
      "/rustdoc/sci_cream/recipe/struct.Recipe.html#method.new",
    );
  });

  it("returns the file's own route, the inverse of `rustdocFileOf`", () => {
    const route = "/rustdoc/sci_cream/src/sci_cream/lib.rs.html";
    expect(rustdocRouteOf({ pathname: rustdocFileOf(route), hash: "" })).toBe(route);
  });

  // A frame showing anything else, such as the blank page it starts on, has no route to show:
  // `about:blank`'s pathname is `blank`
  it.each(["blank", "/docs/reference/sweeteners", "/rustdoc/sci_cream/index.html"])(
    "has no route for %s",
    (pathname) => {
      expect(rustdocRouteOf({ pathname, hash: "" })).toBeUndefined();
    },
  );
});

describe("referenceUrlOf", () => {
  it("names the chapter owning a section of the docs page", () => {
    expect(referenceUrlOf({ pathname: RUSTDOC_DOCS_PAGE, hash: "#pod" })).toBe(
      "/docs/reference/sweeteners#pod",
    );
  });

  it("names a chapter's route for its own heading", () => {
    expect(referenceUrlOf({ pathname: RUSTDOC_DOCS_PAGE, hash: "#cocoa" })).toBe(
      "/docs/reference/cocoa",
    );
  });

  // The `docs` module's page, which its own modules link up to, and any other page's sections
  it.each([
    { pathname: RUSTDOC_DOCS_PAGE, hash: "" },
    { pathname: "/rustdoc-files/sci_cream/recipe/struct.Recipe.html", hash: "#method.new" },
  ])("has no URL for $pathname$hash", (location) => {
    expect(referenceUrlOf(location)).toBeUndefined();
  });

  it("throws for an anchor no chapter owns", () => {
    expect(() => referenceUrlOf({ pathname: RUSTDOC_DOCS_PAGE, hash: "#no-such-anchor" })).toThrow(
      "No chapter of the Reference owns the anchor #no-such-anchor",
    );
  });
});
