import { describe, expect, test } from "vitest";

import { Category, allSpecEntries, getSpecEntryByName } from "@workspace/sci-cream";

import { resolveReferenceLink } from "@/__tests__/unit/reference";
import { resolveRustdocLink } from "@/__tests__/unit/rustdoc";
import { specDocs, specKindOf, type SpecDocs } from "@/lib/sci-cream/spec-docs";

/** An entry's docs, which every built-in one has, looked up by ingredient name */
function docsFor(name: string): SpecDocs {
  const docs = specDocs(getSpecEntryByName(name));
  if (docs === undefined) throw new Error(`No docs for ${name}`);
  return docs;
}

/** The titles of an entry's Reference chapters, looked up by ingredient name */
function titlesFor(name: string): string[] {
  return docsFor(name).chapters.map((c) => c.title);
}

/** What an entry's chapter of the given title says it covers, looked up by ingredient name */
function aboutFor(name: string, title: string): string | undefined {
  return docsFor(name).chapters.find((c) => c.title === title)?.about;
}

describe("specKindOf", () => {
  test("every embedded entry has a recognized spec type with a docs page", () => {
    for (const entry of allSpecEntries) {
      expect(specKindOf(entry)).toBeTypeOf("string");
      expect(specDocs(entry)).toBeDefined();
    }
  });

  test("aliases report AliasSpec", () => {
    expect(specKindOf(getSpecEntryByName("Whole Milk"))).toBe("AliasSpec");
  });

  test("unrecognized shapes yield no docs", () => {
    expect(specDocs({ name: "x", category: Category.Dairy })).toBeUndefined();
  });
});

describe("specDocs", () => {
  test("the spec type points at its rustdoc", () => {
    expect(docsFor("Sucrose").type).toEqual({
      kind: "SweetenerSpec",
      href: "/rustdoc/sci_cream/specs/sweetener/struct.SweetenerSpec.html",
    });
  });

  test("kind rules add their chapters", () => {
    expect(titlesFor("70% Dark Chocolate")).toContain("Cocoa");
    expect(titlesFor("Cocoa Powder, 10/12% Fat")).toContain("Cocoa");
    expect(titlesFor("Lindt EXCELLENCE 70% Cacao Dark Chocolate")).toContain("Cocoa");
    expect(titlesFor("Sucrose")).toContain("Sweeteners");
    expect(titlesFor("Sucrose")).toContain("Anti-freezing power (PAC)");
    expect(titlesFor("3.25% Milk")).toContain("Dairy");
    expect(titlesFor("Sealtest 3.25% Milk")).toContain("Dairy");
    expect(titlesFor("USDA Whole Milk")).toContain("Dairy");
  });

  test("field rules distinguish sugars, polyols, artificial sweeteners, and fibers", () => {
    expect(titlesFor("Sucrose")).toContain("Sugars");
    expect(titlesFor("Sucrose")).not.toContain("Polyols");
    expect(titlesFor("Xylitol")).toContain("Polyols");
    expect(titlesFor("Xylitol")).not.toContain("Sugars");
    expect(titlesFor("Splenda (Stevia)")).toContain("Artificial sweeteners");
    expect(titlesFor("HP Inulin Powder")).toContain("Fibers");
  });

  test("only sweeteners get the fibers chapter, not every entry with fiber", () => {
    expect(titlesFor("Strawberry")).not.toContain("Fibers");
    expect(titlesFor("Almond")).not.toContain("Fibers");
  });

  test("name rules catch glucose syrups and powders", () => {
    expect(titlesFor("Glucose Syrup 42 DE")).toContain("Glucose syrups");
    expect(titlesFor("High Fructose Corn Syrup 42")).toContain("Glucose syrups");
    expect(titlesFor("HFCS 42")).toContain("Glucose syrups");
    expect(titlesFor("Sucrose")).not.toContain("Glucose syrups");
  });

  test("chapter links go to the Reference, at a section's anchor within its chapter", () => {
    const chocolate = docsFor("70% Dark Chocolate").chapters;
    expect(chocolate.find((c) => c.title === "Cocoa")?.href).toBe("/docs/reference/cocoa");

    const sucrose = docsFor("Sucrose").chapters;
    expect(sucrose.find((c) => c.title === "Anti-freezing power (PAC)")?.href).toBe(
      "/docs/reference/freezing-point-depression#pac-afp-fpdf-se",
    );
  });

  test("every embedded entry's docs resolve, in the crate's docs build or the Reference", () => {
    const hrefs = new Set(
      allSpecEntries.flatMap((entry) => {
        const docs = specDocs(entry);
        return docs === undefined ? [] : [docs.type.href, ...docs.chapters.map((c) => c.href)];
      }),
    );
    const broken = [...hrefs].flatMap((href) => {
      const problem = href.startsWith("/rustdoc/")
        ? resolveRustdocLink(href)
        : resolveReferenceLink(href);
      return problem === undefined ? [] : [`${href}: ${problem}`];
    });
    expect(broken).toEqual([]);
  });

  test("chapters contributed by more than one rule appear once", () => {
    const titles = titlesFor("Splenda (Stevia)");
    expect(new Set(titles).size).toBe(titles.length);
  });

  test("the sugars, polyols, and artificial sweeteners lines name those in the entry", () => {
    expect(aboutFor("Sucrose", "Sugars")).toBe("How the common ones differ, including sucrose");
    expect(aboutFor("Splenda (Stevia)", "Polyols")).toBe("Sugar alcohols, including erythritol");
    expect(aboutFor("Splenda (Stevia)", "Artificial sweeteners")).toBe(
      "Sweeteners that add no bulk, including steviosides",
    );
  });

  test("the lines leave out what has no section of its own", () => {
    const aboutWith = (title: string, sweeteners: object) =>
      specDocs({
        name: "x",
        category: Category.Sweetener,
        SweetenerSpec: { sweeteners },
      })?.chapters.find((c) => c.title === title)?.about;

    expect(aboutWith("Sugars", { sugars: { glucose: 60, fructose: 30, other: 10 } })).toBe(
      "How the common ones differ, including glucose and fructose",
    );
    expect(aboutWith("Sugars", { sugars: { other: 100 } })).toBe("How the common ones differ");
    expect(aboutWith("Polyols", { polyols: { other: 100 } })).toBe(
      "Sugar alcohols, most with fewer calories than sugar",
    );
  });
});
