import { describe, it, expect } from "vitest";

import { docsHref, findDocsTrail, type DocsNavNode } from "./docs";

/** A nav node with no headings. */
function node(slug: string, title: string, children: DocsNavNode[] = []): DocsNavNode {
  return { slug, title, headings: [], children };
}

describe("docsHref", () => {
  it("serves every page at its slug, nested ones included", () => {
    expect(docsHref("overview")).toBe("/docs/overview");
    expect(docsHref("other-resources/science")).toBe("/docs/other-resources/science");
  });
});

describe("findDocsTrail", () => {
  const science = node("other-resources/science", "Science");
  const otherResources = node("other-resources", "Other Resources", [science]);
  const overview = node("overview", "Overview");
  const nav = [overview, otherResources];

  it("leads from the top of the contents down to the page", () => {
    expect(findDocsTrail(nav, "other-resources/science")).toEqual([otherResources, science]);
  });

  it("is the page alone at the top level", () => {
    expect(findDocsTrail(nav, "overview")).toEqual([overview]);
  });

  it("is undefined for a page the contents don't list", () => {
    expect(findDocsTrail(nav, "unlisted")).toBeUndefined();
  });
});
