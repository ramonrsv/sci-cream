import { test, expect, type Page } from "@playwright/test";

import { allSpecEntries, specEntryName } from "@workspace/sci-cream";

import { builtInIngredientPath } from "@/lib/entry-paths";
import { specKindOf } from "@/lib/sci-cream/spec-docs";
import { goToPageAndWaitFor, parkCursor } from "@/__tests__/e2e/util";

/**
 * Built-in ingredients whose specs are captured, by spec type, each with its screenshot's suffix.
 * They're picked to give most of their type's fields. A type whose list takes more than one shape,
 * as a sweetener's and a blend's do, has one of each.
 */
const EXAMPLES: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  AlcoholSpec: { alcohol: "Baileys Irish Cream" },
  AliasSpec: { alias: "Glucose Syrup" },
  ChocolateLabelSpec: { "chocolate-label": "Cadbury Dairy Milk Chocolate (UK)" },
  ChocolateSpec: { chocolate: "Valrhona Ivoire 35% White Chocolate" },
  CocoaPowderSpec: { "cocoa-powder": "Valrhona Unsweetened Cocoa Powder" },
  CompositeSpec: {
    "composite-by-parts": "Underbelly General Purpose Stabilizer Blend",
    "composite-by-percentage": "Lindt Hazelnut Milk Chocolate Spread",
    "composite-with-own-spec": "Joyful Nut Pistachio Butter",
  },
  DairyLabelSpec: { "dairy-label": "Lactantia UltraPur 2% Ultrafiltered Lactose-Free Milk" },
  DairySheetSpec: { "dairy-sheet": "USDA Salted Butter" },
  DairySimpleSpec: { "dairy-simple": "Micellar Casein Isolate" },
  EggSpec: { egg: "USDA Raw Whole Egg" },
  EmulsifierSpec: { emulsifier: "Liquid Soy Lecithin" },
  FruitSpec: { fruit: "Lemon Juice" },
  FullSpec: { full: "Coconut Oil" },
  MicroSpec: { micro: "Salt" },
  NutSpec: { nut: "Pistachio" },
  StabilizerSpec: { stabilizer: "Guar Gum" },
  SweetenerSpec: {
    "sweetener-by-dry-weight": "High Fructose Corn Syrup 42",
    "sweetener-by-total-weight": "Splenda (Sucralose)",
  },
};

/** Open the page of the built-in ingredient `name`, and return its spec's card */
async function goToSpec(page: Page, name: string) {
  await goToPageAndWaitFor(page, builtInIngredientPath(name));
  const spec = page.getByTestId("ingredient-spec");
  await expect(spec.getByTestId("panel-title")).toHaveText("Specification");
  return spec;
}

test.describe("Visual Regression: Ingredient Spec", () => {
  test("every spec type has an example, of that type", () => {
    const kindOf = new Map(
      allSpecEntries.map((entry) => [specEntryName(entry), specKindOf(entry)]),
    );

    expect(Object.keys(EXAMPLES).sort()).toEqual([...new Set(kindOf.values())].sort());
    for (const [kind, examples] of Object.entries(EXAMPLES)) {
      for (const name of Object.values(examples)) expect(kindOf.get(name), name).toBe(kind);
    }
  });

  for (const [kind, examples] of Object.entries(EXAMPLES)) {
    for (const [suffix, name] of Object.entries(examples)) {
      test(`${kind} - ${name}`, async ({ page }) => {
        const spec = await goToSpec(page, name);
        await expect(spec.getByTestId("spec-list")).toBeVisible();
        await expect.soft(spec).toHaveScreenshot(`ingredient-spec-${suffix}.png`);
      });
    }
  }

  test("a spec's JSON", async ({ page }) => {
    const spec = await goToSpec(page, "USDA Salted Butter");
    await spec.getByRole("radio", { name: "JSON" }).click();
    await parkCursor(page);

    await expect(spec.getByRole("tree")).toBeVisible();
    await expect.soft(spec).toHaveScreenshot("ingredient-spec-json.png");
  });
});
