import { describe, it, expect, beforeAll } from "vitest";

import { Category, CompKey, getTsEnumStrings, TsCategory } from "@workspace/sci-cream";
import type { Bridge } from "@workspace/sci-cream";

import { ingredientCategory } from "@/app/_elements/category-dot";
import {
  ROW_DETAIL_KEYS,
  ROW_DETAIL_MAX_FIGURES,
  rowDetailKeys,
  type RowDetailEntry,
} from "@/lib/recipe/row-detail-keys";

let bridge: Bridge;

beforeAll(async () => {
  const { Bridge, new_ingredient_database_seeded_from_embedded_data } =
    await import("@workspace/sci-cream");
  bridge = new Bridge(new_ingredient_database_seeded_from_embedded_data());
});

/** A getter reading `values`, and zero for any key it leaves out */
const getterOf =
  (values: Partial<Record<CompKey, number>>) =>
  (key: CompKey): number =>
    values[key] ?? 0;

/** The keys the row details show for the built-in ingredient named `name` */
function keysOf(name: string): CompKey[] {
  const ingredient = bridge.get_ingredient_by_name(name);
  const composition = ingredient.composition;
  try {
    return rowDetailKeys(ingredientCategory(ingredient), (key) => composition.get(key));
  } finally {
    composition.free();
    ingredient.free();
  }
}

/** Each built-in ingredient's category, with the figures its composition has for every key */
function builtInFigures(): { name: string; category: Category; get: (key: CompKey) => number }[] {
  return bridge.get_all_ingredients().map((ingredient) => {
    const composition = ingredient.composition;
    const values = new Map<CompKey, number>();
    for (const entry of Object.values(ROW_DETAIL_KEYS).flat()) {
      for (const key of typeof entry === "object" ? entry.parts : [entry]) {
        values.set(key, composition.get(key));
      }
    }
    const figures = {
      name: ingredient.name,
      category: ingredientCategory(ingredient),
      get: (key: CompKey) => values.get(key) ?? 0,
    };
    composition.free();
    ingredient.free();
    return figures;
  });
}

const isFixed = (entry: RowDetailEntry): entry is CompKey => typeof entry !== "object";

describe("ROW_DETAIL_KEYS", () => {
  it("lists every category", () => {
    expect(Object.keys(ROW_DETAIL_KEYS).sort()).toEqual(getTsEnumStrings(TsCategory).sort());
  });

  it("fits each category's fixed keys in the details, with no key twice", () => {
    for (const entries of Object.values(ROW_DETAIL_KEYS)) {
      expect(entries.filter(isFixed).length).toBeLessThanOrEqual(ROW_DETAIL_MAX_FIGURES);
      const keys = entries.flatMap((entry) => (isFixed(entry) ? [entry] : entry.parts));
      expect(new Set(keys).size).toBe(keys.length);
    }
  });

  it("gives chocolate and nut ingredients their hardness factor", () => {
    expect(ROW_DETAIL_KEYS[Category.Chocolate]).toContain(CompKey.HF);
    expect(ROW_DETAIL_KEYS[Category.Nut]).toContain(CompKey.HF);
  });

  it("shows each category's fixed keys as nonzero for some built-in ingredient of it", () => {
    const figures = builtInFigures();
    for (const [category, entries] of Object.entries(ROW_DETAIL_KEYS)) {
      const ofCategory = figures.filter((figure) => figure.category === category);
      expect(ofCategory.length, category).toBeGreaterThan(0);
      for (const key of entries.filter(isFixed)) {
        const nonzero = ofCategory.some(({ get }) => get(key) !== 0);
        expect(nonzero, `${category}: ${CompKey[key]}`).toBe(true);
      }
    }
  });

  it("gives every built-in ingredient from one to the most figures the details hold", () => {
    for (const { name, category, get } of builtInFigures()) {
      const count = rowDetailKeys(category, get).length;
      expect(count, name).toBeGreaterThan(0);
      expect(count, name).toBeLessThanOrEqual(ROW_DETAIL_MAX_FIGURES);
    }
  });
});

describe("rowDetailKeys", () => {
  it("keeps a category's fixed keys in order, whatever their figures", () => {
    expect(rowDetailKeys(Category.Dairy, getterOf({}))).toEqual([
      CompKey.TotalFats,
      CompKey.MSNF,
      CompKey.TotalProteins,
      CompKey.TotalSugars,
      CompKey.TotalPAC,
    ]);
  });

  it("names a group's parts the ingredient has, largest first, in the group's place", () => {
    const get = getterOf({ [CompKey.TotalFiber]: 20, [CompKey.TotalSugars]: 60 });
    expect(rowDetailKeys(Category.Sweetener, get)).toEqual([
      CompKey.TotalSolids,
      CompKey.TotalSugars,
      CompKey.TotalFiber,
      CompKey.POD,
      CompKey.TotalPAC,
    ]);
  });

  it("names only as many parts as fit beside the fixed keys", () => {
    const get = getterOf({
      [CompKey.TotalSugars]: 10,
      [CompKey.TotalPolyols]: 30,
      [CompKey.TotalArtificial]: 20,
      [CompKey.TotalFiber]: 40,
    });
    expect(rowDetailKeys(Category.Sweetener, get)).toEqual([
      CompKey.TotalSolids,
      CompKey.TotalFiber,
      CompKey.TotalPolyols,
      CompKey.POD,
      CompKey.TotalPAC,
    ]);
  });

  it("leaves a group out where the ingredient has none of its parts", () => {
    expect(rowDetailKeys(Category.Stabilizer, getterOf({}))).toEqual([CompKey.TotalStabilizers]);
  });

  it("names a built-in blend's stabilizers and a lecithin's emulsifier", () => {
    const blend = keysOf("Underbelly General Purpose Stabilizer Blend");
    expect(blend).toEqual([
      CompKey.TotalStabilizers,
      CompKey.LocustBeanGum,
      CompKey.GuarGum,
      CompKey.Carrageenans,
      CompKey.TotalCarbohydrates,
    ]);

    expect(keysOf("Liquid Soy Lecithin")).toEqual([
      CompKey.TotalEmulsifiers,
      CompKey.Lecithin,
      CompKey.TotalFats,
    ]);
  });

  it("names what a stabilizer is made of after its stabilizers, in the room they leave", () => {
    expect(keysOf("Gelatin")).toEqual([
      CompKey.TotalStabilizers,
      CompKey.Gelatin,
      CompKey.TotalProteins,
    ]);
    expect(keysOf("Underbelly Easy-to-find Stabilizer Blend")).toEqual([
      CompKey.TotalStabilizers,
      CompKey.Gelatin,
      CompKey.XanthanGum,
      CompKey.TotalProteins,
      CompKey.TotalCarbohydrates,
    ]);
    expect(rowDetailKeys(Category.Stabilizer, getterOf({ [CompKey.TotalFats]: 100 }))).toEqual([
      CompKey.TotalStabilizers,
      CompKey.TotalFats,
    ]);
  });

  it("gives a nut its own fat and solids non-fat, and an egg its own figures", () => {
    expect(keysOf("Nutella Hazelnut Spread with Cocoa")).toEqual([
      CompKey.NutFat,
      CompKey.NutSNF,
      CompKey.TotalFats,
      CompKey.TotalSugars,
      CompKey.HF,
    ]);
    expect(keysOf("Egg Yolk")).toEqual([
      CompKey.EggSolids,
      CompKey.EggFat,
      CompKey.EggProteins,
      CompKey.YolkSolids,
      CompKey.TotalEmulsifiers,
    ]);
  });

  it("names a sugar's sugars alone, and an inulin's fiber before its sugars", () => {
    expect(keysOf("Sucrose")).toEqual([
      CompKey.TotalSolids,
      CompKey.TotalSugars,
      CompKey.POD,
      CompKey.TotalPAC,
    ]);
    expect(keysOf("Inulin Powder")).toEqual([
      CompKey.TotalSolids,
      CompKey.TotalFiber,
      CompKey.TotalSugars,
      CompKey.POD,
      CompKey.TotalPAC,
    ]);
  });
});
