import { describe, expect, it } from "vitest";

import { rustdocFileUrl, rustdocRouteOf } from "@/lib/rustdoc";

describe("rustdocFileUrl", () => {
  it("names the file a route's page is, under /rustdoc-files/", () => {
    expect(rustdocFileUrl(["sci_cream", "recipe", "struct.Recipe.html"])).toBe(
      "/rustdoc-files/sci_cream/recipe/struct.Recipe.html",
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

  it("returns the file's own route, the inverse of `rustdocFileUrl`", () => {
    const path = ["sci_cream", "src", "sci_cream", "lib.rs.html"];
    expect(rustdocRouteOf({ pathname: rustdocFileUrl(path), hash: "" })).toBe(
      `/rustdoc/${path.join("/")}`,
    );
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
