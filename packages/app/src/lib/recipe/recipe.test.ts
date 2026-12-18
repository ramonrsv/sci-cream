import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, beforeEach } from "vitest";

import { MAX_RECIPES, RECIPE_TOTAL_ROWS } from "@/lib/styles/sizes";
import {
  makeRecipeId,
  makeEmptyRecipeContext,
  isRecipeEmpty,
  isRowFilled,
  lastFilledRowIndex,
  filledRows,
  isRecipeFull,
  makeBlankRow,
  makeRowOrderUpdates,
  makeMovedRowUpdates,
  makeRemovedRowUpdates,
  makeInsertedRowUpdates,
  recipeHasIngredients,
  calculateMixTotal,
  effectiveMixTotal,
  makeSciCreamRecipe,
  makeLightRecipe,
  makeLightRecipeAllRows,
  makeBalanceLocks,
  makeBalanceInputs,
  makeBalancedRecipeUpdates,
  makeResizedRecipeUpdates,
  roundQuantity,
  makeUpdatedRecipe,
  makeUpdatedRecipeContext,
  makeUpdatedRow,
  makeEmptyRecipe,
  makeRecipeBaseline,
  isRecipeDirty,
  isRecipeRenamed,
  clearRecipeIdentity,
  withRecipeIdentity,
  stringifyRecipeToStore,
  makeUpdatedRecipeFromStore,
  type Recipe,
  addIngredientToStore,
  parseRecipeString,
  type RecipeStore,
  ingredientInStore,
} from "./recipe";

import { makeWasmResourcesFromEmbeddedData, type WasmResources } from "@/lib/resources/wasm";

import {
  TsCategory,
  CompKey,
  Ingredient,
  Composition,
  MixProperties,
  RecipeLine,
  Bridge as WasmBridge,
  new_ingredient_database_seeded_from_embedded_data,
  PropKey,
  type BalanceTargets,
  type LightRecipe,
} from "@workspace/sci-cream";

vi.mock("@workspace/sci-cream", async () => {
  const actual = await vi.importActual("@workspace/sci-cream");
  return {
    ...actual,
    into_ingredient_from_spec: vi.fn((spec: { name?: string }) => {
      const ingredient = { name: spec.name || "Test Ingredient", composition: new Composition() };
      return ingredient;
    }),
  };
});

// ---------------------------------------------------------------------------
// Helper functions
// ---------------------------------------------------------------------------

describe("Recipe Helper Functions", () => {
  // ---- makeRecipeId ----------------------------------------------------------------------------

  describe("makeRecipeId", () => {
    it("should return 'Recipe' for index 0 and 'Ref N' for others", () => {
      expect(makeRecipeId(0)).toBe("Recipe");
      expect(makeRecipeId(1)).toBe("Ref A");
      expect(makeRecipeId(2)).toBe("Ref B");
      expect(makeRecipeId(3)).toBe("Ref C");
    });
  });

  // ---- makeEmptyRecipeContext -------------------------------------------------------------------

  describe("makeEmptyRecipeContext", () => {
    it("should create a context with correct number of recipes", () => {
      const context = makeEmptyRecipeContext();
      expect(context.recipes).toHaveLength(MAX_RECIPES);
    });

    it("should create recipes with correct number of ingredient rows", () => {
      const context = makeEmptyRecipeContext();
      context.recipes.forEach((recipe) => {
        expect(recipe.ingredientRows).toHaveLength(RECIPE_TOTAL_ROWS);
      });
    });

    it("should assign id 'Recipe' to first slot and 'Ref N' to others", () => {
      const context = makeEmptyRecipeContext();
      expect(context.recipes[0].id).toBe("Recipe");
      expect(context.recipes[1].id).toBe("Ref A");
      expect(context.recipes[2].id).toBe("Ref B");
    });

    it("should initialize ingredient rows with correct indices", () => {
      const context = makeEmptyRecipeContext();
      context.recipes[0].ingredientRows.forEach((row, idx) => {
        expect(row.index).toBe(idx);
        expect(row.name).toBe("");
        expect(row.quantity).toBeUndefined();
        expect(row.ingredient).toBeUndefined();
      });
    });

    it("should initialize mix properties for each recipe", () => {
      const context = makeEmptyRecipeContext();
      context.recipes.forEach((recipe) => {
        expect(recipe.mixProperties).toBeInstanceOf(MixProperties);
      });
    });
  });

  // ---- isRecipeEmpty ----------------------------------------------------------------------------

  describe("isRecipeEmpty", () => {
    let recipe: Recipe;

    beforeEach(() => {
      recipe = makeEmptyRecipeContext().recipes[0];
    });

    it("should return true when mixTotal is undefined", () => {
      recipe.mixTotal = undefined;
      expect(isRecipeEmpty(recipe)).toBe(true);
    });

    it("should return true when mixTotal is 0", () => {
      recipe.mixTotal = 0;
      expect(isRecipeEmpty(recipe)).toBe(true);
    });

    it("should return false when mixTotal is positive", () => {
      recipe.mixTotal = 100;
      expect(isRecipeEmpty(recipe)).toBe(false);
    });

    it("should return false when mixTotal is negative (edge case)", () => {
      recipe.mixTotal = -1;
      expect(isRecipeEmpty(recipe)).toBe(false);
    });
  });

  // ---- isRowFilled / lastFilledRowIndex ---------------------------------------------------------

  describe("isRowFilled", () => {
    it("should treat a row with a name, a quantity, or both as filled", () => {
      expect(isRowFilled({ index: 0, name: "Whole Milk", quantity: 100 })).toBe(true);
      expect(isRowFilled({ index: 0, name: "Whole Milk", quantity: undefined })).toBe(true);
      expect(isRowFilled({ index: 0, name: "", quantity: 100 })).toBe(true);
    });

    it("should treat a row with neither a name nor a quantity as empty", () => {
      expect(isRowFilled({ index: 0, name: "", quantity: undefined })).toBe(false);
    });

    it("should treat a zero quantity as filled, since the user typed it", () => {
      expect(isRowFilled({ index: 0, name: "", quantity: 0 })).toBe(true);
    });
  });

  describe("lastFilledRowIndex", () => {
    let recipe: Recipe;

    beforeEach(() => {
      recipe = makeEmptyRecipe(0);
    });

    it("should return -1 for a recipe with no filled rows", () => {
      expect(lastFilledRowIndex(recipe)).toBe(-1);
    });

    it("should return the index of the only filled row", () => {
      recipe.ingredientRows[0].name = "Whole Milk";
      expect(lastFilledRowIndex(recipe)).toBe(0);
    });

    it("should return the last filled index when filled rows are contiguous", () => {
      [0, 1, 2].forEach((idx) => (recipe.ingredientRows[idx].name = "Whole Milk"));
      expect(lastFilledRowIndex(recipe)).toBe(2);
    });

    it("should look past empty rows to the last filled one when rows are not contiguous", () => {
      recipe.ingredientRows[0].name = "Whole Milk";
      recipe.ingredientRows[1].quantity = 50;
      recipe.ingredientRows[5].name = "Sucrose";
      expect(lastFilledRowIndex(recipe)).toBe(5);
    });

    it("should return the final index when the last slot is filled", () => {
      recipe.ingredientRows[RECIPE_TOTAL_ROWS - 1].name = "Salt";
      expect(lastFilledRowIndex(recipe)).toBe(RECIPE_TOTAL_ROWS - 1);
    });
  });

  // ---- recipeHasIngredients ---------------------------------------------------------------------

  describe("recipeHasIngredients", () => {
    let recipe: Recipe;

    // Mark a row as resolved to a valid ingredient.
    const withIngredient = (index: number) => {
      recipe.ingredientRows[index].ingredient = new Ingredient(
        `Ingredient ${index}`,
        TsCategory.Dairy,
        new Composition(),
      );
    };

    beforeEach(() => {
      recipe = makeEmptyRecipeContext().recipes[0];
    });

    it("should return false for an empty recipe", () => {
      expect(recipeHasIngredients(recipe)).toBe(false);
    });

    it("should return true for a valid ingredient with a zero quantity", () => {
      withIngredient(0);
      recipe.ingredientRows[0].quantity = 0;
      expect(recipeHasIngredients(recipe)).toBe(true);
    });

    it("should return true for a valid ingredient with no quantity", () => {
      withIngredient(0);
      recipe.ingredientRows[0].quantity = undefined;
      expect(recipeHasIngredients(recipe)).toBe(true);
    });

    it("should return false when only orphan quantities are present", () => {
      recipe.ingredientRows[0].quantity = 40;
      recipe.ingredientRows[0].ingredient = undefined;
      expect(recipeHasIngredients(recipe)).toBe(false);
    });
  });

  // ---- calculateMixTotal ------------------------------------------------------------------------

  describe("calculateMixTotal", () => {
    let recipe: Recipe;

    // Mark a row as resolved to a valid ingredient so its quantity counts toward the mix total.
    const withIngredient = (index: number) => {
      recipe.ingredientRows[index].ingredient = new Ingredient(
        `Ingredient ${index}`,
        TsCategory.Dairy,
        new Composition(),
      );
    };

    beforeEach(() => {
      recipe = makeEmptyRecipeContext().recipes[0];
    });

    it("should return undefined when all quantities are undefined", () => {
      expect(calculateMixTotal(recipe)).toBeUndefined();
    });

    it("should sum all defined quantities of valid-ingredient rows", () => {
      [0, 1, 2].forEach(withIngredient);
      recipe.ingredientRows[0].quantity = 50;
      recipe.ingredientRows[1].quantity = 30;
      recipe.ingredientRows[2].quantity = 20;
      expect(calculateMixTotal(recipe)).toBe(100);
    });

    it("should skip undefined quantities when at least one valid row is defined", () => {
      [0, 1, 2].forEach(withIngredient);
      recipe.ingredientRows[0].quantity = 50;
      recipe.ingredientRows[1].quantity = undefined;
      recipe.ingredientRows[2].quantity = 30;
      expect(calculateMixTotal(recipe)).toBe(80);
    });

    it("should handle decimal quantities", () => {
      [0, 1].forEach(withIngredient);
      recipe.ingredientRows[0].quantity = 33.33;
      recipe.ingredientRows[1].quantity = 66.67;
      expect(calculateMixTotal(recipe)).toBeCloseTo(100, 2);
    });

    it("should handle zero quantities", () => {
      [0, 1].forEach(withIngredient);
      recipe.ingredientRows[0].quantity = 0;
      recipe.ingredientRows[1].quantity = 100;
      expect(calculateMixTotal(recipe)).toBe(100);
    });

    it("should exclude orphan quantities (rows without a valid ingredient)", () => {
      withIngredient(0);
      recipe.ingredientRows[0].quantity = 60;
      recipe.ingredientRows[1].quantity = 40;
      recipe.ingredientRows[1].ingredient = undefined;
      expect(calculateMixTotal(recipe)).toBe(60);
    });

    it("should return undefined when only orphan quantities are present", () => {
      recipe.ingredientRows[0].quantity = 40;
      recipe.ingredientRows[0].ingredient = undefined;
      expect(calculateMixTotal(recipe)).toBeUndefined();
    });
  });

  // ---- makeSciCreamRecipe -----------------------------------------------------------------------

  describe("makeSciCreamRecipe", () => {
    let recipe: Recipe;

    beforeEach(() => {
      recipe = makeEmptyRecipeContext().recipes[0];
    });

    it("should create SciCreamRecipe with correct name", () => {
      recipe.name = "Test Recipe";
      const sciCreamRecipe = makeSciCreamRecipe(recipe);
      expect(sciCreamRecipe.name).toBe("Test Recipe");
    });

    it("should return empty recipe lines when no ingredients have both ingredient and quantity", () => {
      expect(makeSciCreamRecipe(recipe).lines.length).toEqual(0);
    });

    it("should filter out rows without ingredient", () => {
      recipe.ingredientRows[0].quantity = 50;
      recipe.ingredientRows[0].ingredient = undefined;
      expect(makeSciCreamRecipe(recipe).lines.length).toEqual(0);
    });

    it("should filter out rows without quantity", () => {
      recipe.ingredientRows[0].ingredient = {
        name: "Test",
        composition: new Composition(),
      } as Ingredient;
      recipe.ingredientRows[0].quantity = undefined;
      expect(makeSciCreamRecipe(recipe).lines.length).toEqual(0);
    });

    it("should create RecipeLines for valid rows", () => {
      const comp1 = new Composition();
      const comp2 = new Composition();
      recipe.ingredientRows[0].ingredient = new Ingredient("Milk", TsCategory.Dairy, comp1);
      recipe.ingredientRows[1].ingredient = new Ingredient("Sugar", TsCategory.Sweetener, comp2);
      recipe.ingredientRows[0].quantity = 50;
      recipe.ingredientRows[1].quantity = 30;

      const lines = makeSciCreamRecipe(recipe).lines;
      expect(lines).toHaveLength(2);
      expect(lines[0]).toBeInstanceOf(RecipeLine);
      expect(lines[1]).toBeInstanceOf(RecipeLine);
      expect(lines[0].amount).toBe(50);
      expect(lines[1].amount).toBe(30);
    });
  });

  // ---- makeLightRecipe --------------------------------------------------------------------------

  describe("makeLightRecipe", () => {
    let recipe: Recipe;
    const wasmBridge = new WasmBridge(new_ingredient_database_seeded_from_embedded_data());
    const hasIngredient = (name: string) => wasmBridge.has_ingredient(name);

    beforeEach(() => {
      recipe = makeEmptyRecipeContext().recipes[0];
    });

    it("should return empty recipe lines when no ingredients have both ingredient and quantity", () => {
      expect(makeLightRecipe(recipe, hasIngredient).length).toEqual(0);
    });

    it("should filter out rows without ingredient name", () => {
      recipe.ingredientRows[0].quantity = 50;
      expect(makeLightRecipe(recipe, hasIngredient).length).toEqual(0);
    });

    it("should include rows with undefined quantity as 0 (so the balancer can fill them)", () => {
      recipe.ingredientRows[0].name = "Whole Milk";
      recipe.ingredientRows[0].quantity = undefined;
      const lines = makeLightRecipe(recipe, hasIngredient);
      expect(lines).toEqual([["Whole Milk", 0]]);
    });

    it("should filter out rows with invalid ingredient names", () => {
      recipe.ingredientRows[0].name = "Invalid Ingredient";
      recipe.ingredientRows[0].quantity = 50;
      expect(makeLightRecipe(recipe, hasIngredient).length).toEqual(0);
    });

    it("should create [name, quantity] for valid rows", () => {
      recipe.ingredientRows[0].name = "Whole Milk";
      recipe.ingredientRows[1].name = "Sucrose";
      recipe.ingredientRows[0].quantity = 50;
      recipe.ingredientRows[1].quantity = 30;

      const lines = makeLightRecipe(recipe, hasIngredient);
      expect(lines).toHaveLength(2);
      expect(lines[0]).toEqual(["Whole Milk", 50]);
      expect(lines[1]).toEqual(["Sucrose", 30]);
    });
  });

  // ---- makeLightRecipeAllRows --------------------------------------------------------------------

  describe("makeLightRecipeAllRows", () => {
    it("keeps named rows in editor order, including unresolved names, and zeroes unset qty", () => {
      const recipe = makeEmptyRecipe(0);
      recipe.ingredientRows[1] = { index: 1, name: "3.25% Milk", quantity: 500 };
      recipe.ingredientRows[3] = { index: 3, name: "Totally Unknown", quantity: undefined };
      recipe.ingredientRows[5] = { index: 5, name: "", quantity: 12 }; // nameless: dropped
      recipe.ingredientRows[7] = { index: 7, name: "Sucrose", quantity: 0 };

      expect(makeLightRecipeAllRows(recipe)).toEqual([
        ["3.25% Milk", 500],
        ["Totally Unknown", 0],
        ["Sucrose", 0],
      ]);
    });
  });

  // ---- makeBalanceLocks -------------------------------------------------------------------------

  describe("makeBalanceLocks", () => {
    let recipe: Recipe;
    const wasmBridge = new WasmBridge(new_ingredient_database_seeded_from_embedded_data());
    const hasIngredient = (name: string) => wasmBridge.has_ingredient(name);

    beforeEach(() => {
      recipe = makeEmptyRecipeContext().recipes[0];
      recipe.ingredientRows[0].name = "Whole Milk";
      recipe.ingredientRows[0].quantity = 50;
      recipe.ingredientRows[1].name = "Sucrose";
      recipe.ingredientRows[1].quantity = 30;
    });

    it("returns an empty list when no rows are locked", () => {
      expect(makeBalanceLocks(recipe, hasIngredient, 200)).toEqual([]);
    });

    it("emits [lightIndex, { Fraction }] holding a locked row at its grams in the batch size", () => {
      recipe.ingredientRows[1].locked = true;
      expect(makeBalanceLocks(recipe, hasIngredient, 200)).toEqual([[1, { Fraction: 0.15 }]]);
    });

    it("indexes by light-recipe position, skipping non-eligible rows before a locked one", () => {
      // Row 1 has an unknown ingredient → not eligible, so it isn't a light-recipe line. The
      // locked row 2 becomes light-recipe line 1, not 2.
      recipe.ingredientRows[1] = { index: 1, name: "Definitely Not An Ingredient", quantity: 10 };
      recipe.ingredientRows[2].name = "Egg Yolk";
      recipe.ingredientRows[2].quantity = 20;
      recipe.ingredientRows[2].locked = true;
      expect(makeBalanceLocks(recipe, hasIngredient, 200)).toEqual([[1, { Fraction: 0.1 }]]);
    });

    it("omits a locked row that is not light-recipe eligible", () => {
      recipe.ingredientRows[2] = {
        index: 2,
        name: "Definitely Not An Ingredient",
        quantity: 10,
        locked: true,
      };
      expect(makeBalanceLocks(recipe, hasIngredient, 200)).toEqual([]);
    });

    it("skips a locked row with an unset (undefined) quantity (stays free)", () => {
      recipe.ingredientRows[0].quantity = undefined; // Whole Milk locked but no amount set
      recipe.ingredientRows[0].locked = true;
      recipe.ingredientRows[1].locked = true; // Sucrose, 30
      expect(makeBalanceLocks(recipe, hasIngredient, 200)).toEqual([[1, { Fraction: 0.15 }]]);
    });

    it("emits { Fraction: 0 } for a locked zero-amount row, pinning it out of the balance", () => {
      recipe.ingredientRows[0].quantity = 0; // Whole Milk locked at 0 g
      recipe.ingredientRows[0].locked = true;
      expect(makeBalanceLocks(recipe, hasIngredient, 200)).toEqual([[0, { Fraction: 0 }]]);
    });

    it("emits an entry per locked row, preserving light-recipe order", () => {
      recipe.ingredientRows[0].locked = true;
      recipe.ingredientRows[1].locked = true;
      expect(makeBalanceLocks(recipe, hasIngredient, 200)).toEqual([
        [0, { Fraction: 0.25 }],
        [1, { Fraction: 0.15 }],
      ]);
    });
  });

  // ---- makeBalanceInputs ------------------------------------------------------------------------

  describe("makeBalanceInputs", () => {
    let recipe: Recipe;
    const wasmBridge = new WasmBridge(new_ingredient_database_seeded_from_embedded_data());
    const hasIngredient = (name: string) => wasmBridge.has_ingredient(name);

    beforeEach(() => {
      recipe = makeEmptyRecipeContext().recipes[0];
      recipe.ingredientRows[0].name = "Whole Milk";
      recipe.ingredientRows[0].quantity = 150;
      recipe.ingredientRows[1].name = "Sucrose";
      recipe.ingredientRows[1].quantity = 50;
    });

    it("passes the rows as they stand, with the batch size", () => {
      const inputs = makeBalanceInputs(recipe, hasIngredient, 1000)!;
      expect(inputs.lightRecipe).toEqual([
        ["Whole Milk", 150],
        ["Sucrose", 50],
      ]);
      expect(inputs.batchSize).toBe(1000);
    });

    it("keeps the rows' current total without a batch size", () => {
      expect(makeBalanceInputs(recipe, hasIngredient)!.batchSize).toBe(200);
      expect(makeBalanceInputs(recipe, hasIngredient, 0)!.batchSize).toBe(200);
    });

    it("holds locked rows as fractions of the batch size", () => {
      recipe.ingredientRows[1].locked = true;
      expect(makeBalanceInputs(recipe, hasIngredient, 1000)!.locks).toEqual([
        [1, { Fraction: 0.05 }],
      ]);
    });

    it("gives the evaporation's grams at the batch size", () => {
      recipe.evaporation = 60;
      expect(makeBalanceInputs(recipe, hasIngredient, 1200)!.evaporation).toBe(60);
      recipe.evaporation = undefined;
      expect(makeBalanceInputs(recipe, hasIngredient, 1200)!.evaporation).toBeUndefined();
    });

    it("returns undefined when the balanceable rows total nothing", () => {
      expect(makeBalanceInputs(makeEmptyRecipeContext().recipes[0], hasIngredient)).toBeUndefined();
    });

    // A recipe not yet at the batch size: Balance makes the batch, and the locked Egg Yolk keeps
    // the 20 g it shows, exactly as an absolute-amount lock at that size would hold it.
    it.each([
      [1000, undefined],
      [2500, 60],
    ])("keeps a locked row's grams at a %d g batch, evaporation %s", (batchSize, evaporation) => {
      recipe.ingredientRows[2].name = "Heavy Cream";
      recipe.ingredientRows[2].quantity = 80;
      recipe.ingredientRows[3].name = "Egg Yolk";
      recipe.ingredientRows[3].quantity = 20;
      recipe.ingredientRows[3].locked = true;
      recipe.evaporation = evaporation;
      const targets: BalanceTargets = [[PropKey.TotalSolids, 40]];

      const inputs = makeBalanceInputs(recipe, hasIngredient, batchSize)!;
      const balanced = wasmBridge.balance_recipe(
        inputs.lightRecipe,
        targets,
        inputs.batchSize,
        inputs.locks,
        inputs.evaporation,
      ) as LightRecipe;
      const withAmountLock = wasmBridge.balance_recipe(
        inputs.lightRecipe,
        targets,
        batchSize,
        [[3, { Amount: 20 }]],
        evaporation,
      ) as LightRecipe;

      expect(balanced.reduce((sum, [, grams]) => sum + grams, 0)).toBeCloseTo(batchSize, 9);
      expect(balanced[3][1]).toBeCloseTo(20, 9);
      balanced.forEach(([, grams], i) => expect(grams).toBeCloseTo(withAmountLock[i][1], 9));
    });
  });

  // ---- makeBalancedRecipeUpdates ----------------------------------------------------------------

  describe("roundQuantity", () => {
    it("rounds to the standard step just over 1% of the amount, up to 2 g", () => {
      expect(roundQuantity(749.3)).toBe(750);
      expect(roundQuantity(51.37)).toBe(51.5);
      expect(roundQuantity(3.333)).toBe(3.35);
    });
  });

  describe("makeResizedRecipeUpdates", () => {
    let recipe: Recipe;

    beforeEach(() => {
      recipe = makeEmptyRecipeContext().recipes[0];
      recipe.ingredientRows[0].name = "Whole Milk";
      recipe.ingredientRows[0].quantity = 300;
      recipe.ingredientRows[1].name = "Sucrose";
      recipe.ingredientRows[1].quantity = 100;
      recipe.mixTotal = 400;
    });

    it("scales every quantity by one factor so the recipe makes the batch size", () => {
      const updates = makeResizedRecipeUpdates(recipe, 1000)!;
      expect(updates.rows!.map((row) => row.quantity)).toEqual([750, 250]);
    });

    it("leaves rows without a quantity out of the updates", () => {
      const updates = makeResizedRecipeUpdates(recipe, 1000)!;
      expect(updates.rows!.map((row) => row.index)).toEqual([0, 1]);
    });

    it("scales locked rows too, keeping them locked", () => {
      recipe.ingredientRows[1].locked = true;
      const updates = makeResizedRecipeUpdates(recipe, 200)!;
      expect(updates.rows![1]).toMatchObject({ quantity: 50, locked: true });
    });

    it("scales the evaporation by the same factor", () => {
      recipe.evaporation = 20;
      expect(makeResizedRecipeUpdates(recipe, 1000)!.evaporation).toBe(50);
    });

    it("leaves a recipe without evaporation without it", () => {
      expect(makeResizedRecipeUpdates(recipe, 1000)).not.toHaveProperty("evaporation");
    });

    it("rounds each quantity once, after scaling", () => {
      const updates = makeResizedRecipeUpdates(recipe, 333)!;
      expect(updates.rows!.map((row) => row.quantity)).toEqual([250, 83]);
    });

    it("has nothing to scale in an empty recipe or to a non-positive batch size", () => {
      expect(makeResizedRecipeUpdates(makeEmptyRecipeContext().recipes[0], 1000)).toBeUndefined();
      expect(makeResizedRecipeUpdates(recipe, 0)).toBeUndefined();
      expect(makeResizedRecipeUpdates(recipe, -5)).toBeUndefined();
    });
  });

  describe("makeBalancedRecipeUpdates", () => {
    let recipe: Recipe;
    const wasmBridge = new WasmBridge(new_ingredient_database_seeded_from_embedded_data());
    const hasIngredient = (name: string) => wasmBridge.has_ingredient(name);

    beforeEach(() => {
      recipe = makeEmptyRecipeContext().recipes[0];
      // Populate two eligible rows + leave the rest empty
      recipe.ingredientRows[0].name = "Whole Milk";
      recipe.ingredientRows[0].quantity = 50;
      recipe.ingredientRows[1].name = "Sucrose";
      recipe.ingredientRows[1].quantity = 30;
    });

    it("throws when balanced length doesn't match eligible rows", () => {
      // 2 eligible rows but only 1 balanced entry
      expect(() => makeBalancedRecipeUpdates(recipe, [["Whole Milk", 60]], hasIngredient)).toThrow(
        /balanced length.*does not match eligible row count/,
      );
    });

    it("returns a `rows` array with one entry per eligible row (== balanced.length)", () => {
      const balanced: LightRecipe = [
        ["Whole Milk", 60],
        ["Sucrose", 20],
      ];
      const updates = makeBalancedRecipeUpdates(recipe, balanced, hasIngredient);
      expect(updates.rows).toBeDefined();
      expect(updates.rows!.length).toBe(balanced.length);
    });

    it("writes balanced quantities onto eligible rows by index", () => {
      const balanced: LightRecipe = [
        ["Whole Milk", 60],
        ["Sucrose", 20],
      ];
      const updates = makeBalancedRecipeUpdates(recipe, balanced, hasIngredient);
      expect(updates.rows![0].quantity).toBe(60);
      expect(updates.rows![1].quantity).toBe(20);
    });

    it("excludes non-eligible rows from the updates array (so they pass through unchanged)", () => {
      // Row 2 has an unknown ingredient name → not eligible.
      // Row 3+ are left in the default empty state, also non-eligible.
      // None should appear in updates.rows, so makeUpdatedRecipe leaves them untouched.
      recipe.ingredientRows[2].name = "Definitely Not An Ingredient";
      recipe.ingredientRows[2].quantity = 10;
      const balanced: LightRecipe = [
        ["Whole Milk", 60],
        ["Sucrose", 20],
      ];
      const updates = makeBalancedRecipeUpdates(recipe, balanced, hasIngredient);
      expect(updates.rows!.length).toBe(2);
      expect(updates.rows!.every((row) => row.index === 0 || row.index === 1)).toBe(true);
    });

    it("correctly maps balanced values across a gap of non-eligible rows", () => {
      // Eligible rows: 0 (Whole Milk), 1 (Sucrose), 3 (Egg Yolk).
      // Row 2 is non-eligible (unknown ingredient name) and must be skipped without throwing
      // off the mapping of `balanced[2]` to recipe row 3.
      recipe.ingredientRows[2].name = "Definitely Not An Ingredient";
      recipe.ingredientRows[2].quantity = 10;
      recipe.ingredientRows[3].name = "Egg Yolk";
      recipe.ingredientRows[3].quantity = 20;
      const balanced: LightRecipe = [
        ["Whole Milk", 60],
        ["Sucrose", 20],
        ["Egg Yolk", 15],
      ];
      const updates = makeBalancedRecipeUpdates(recipe, balanced, hasIngredient);
      expect(updates.rows!.map((r) => r.index)).toEqual([0, 1, 3]);
      expect(updates.rows![2].name).toBe("Egg Yolk");
      expect(updates.rows![2].quantity).toBe(15);
    });

    it("writes balanced quantities onto rows that started with undefined quantity", () => {
      // Add a third row with a known ingredient but no starting quantity — eligible now, so the
      // balanced array must have 3 entries and its third value should be written to that row.
      recipe.ingredientRows[2].name = "Egg Yolk";
      recipe.ingredientRows[2].quantity = undefined;
      const balanced: LightRecipe = [
        ["Whole Milk", 60],
        ["Sucrose", 20],
        ["Egg Yolk", 15],
      ];
      const updates = makeBalancedRecipeUpdates(recipe, balanced, hasIngredient);
      expect(updates.rows![2].quantity).toBe(15);
      expect(updates.rows![2].name).toBe("Egg Yolk");
    });

    it("preserves ingredient names on updated rows", () => {
      const balanced: LightRecipe = [
        ["Whole Milk", 60],
        ["Sucrose", 20],
      ];
      const updates = makeBalancedRecipeUpdates(recipe, balanced, hasIngredient);
      expect(updates.rows![0].name).toBe("Whole Milk");
      expect(updates.rows![1].name).toBe("Sucrose");
    });

    it("leaves a locked row's quantity untouched, ignoring its balanced value", () => {
      recipe.ingredientRows[1].locked = true; // Sucrose locked at 30
      const balanced: LightRecipe = [
        ["Whole Milk", 60],
        ["Sucrose", 30.4], // balancer returns it fixed; must not be re-rounded onto the row
      ];
      const updates = makeBalancedRecipeUpdates(recipe, balanced, hasIngredient);
      expect(updates.rows![0].quantity).toBe(60);
      expect(updates.rows![1].quantity).toBe(30);
    });

    it("snaps NNLS-derived floats to the input's sub-unit step (per standardInputStepByPercent)", () => {
      // standardInputStepByPercent(201.25, 1, 2) = "2"  → snap to nearest 2 → 202
      //   (a naive `.toFixed(0)` would give 200)
      // standardInputStepByPercent(4.37, 1, 2) = "0.05" → snap to nearest 0.05 → 4.35
      //   (a naive `.toFixed(1)` would give 4.4, and .toFixed(2) would give 4.37)
      const balanced: LightRecipe = [
        ["Whole Milk", 201.25],
        ["Sucrose", 4.37],
      ];
      const updates = makeBalancedRecipeUpdates(recipe, balanced, hasIngredient);
      expect(updates.rows![0].quantity).toBe(202);
      expect(updates.rows![1].quantity).toBe(4.35);
    });
  });

  // ---- makeUpdatedRecipeContext -----------------------------------------------------------------

  describe("makeUpdatedRecipeContext", () => {
    it("writes a single updated recipe into its `.index` slot", () => {
      const ctx = makeEmptyRecipeContext();
      const updated = makeEmptyRecipe(1);
      updated.name = "renamed-ref-a";

      const next = makeUpdatedRecipeContext(ctx, [updated]);

      expect(next.recipes[1]).toBe(updated);
      expect(next.recipes[1].name).toBe("renamed-ref-a");
      expect(next.recipes[0]).toBe(ctx.recipes[0]);
      expect(next.recipes[2]).toBe(ctx.recipes[2]);
    });

    it("writes multiple updated recipes into their respective slots in one pass", () => {
      const ctx = makeEmptyRecipeContext();
      const updated0 = makeEmptyRecipe(0);
      updated0.name = "a";
      const updated2 = makeEmptyRecipe(2);
      updated2.name = "b";

      const next = makeUpdatedRecipeContext(ctx, [updated0, updated2]);

      expect(next.recipes[0]).toBe(updated0);
      expect(next.recipes[2]).toBe(updated2);
      expect(next.recipes[1]).toBe(ctx.recipes[1]);
    });

    it("returns a new context object (does not mutate input)", () => {
      const ctx = makeEmptyRecipeContext();
      const updated = makeEmptyRecipe(0);
      const next = makeUpdatedRecipeContext(ctx, [updated]);
      expect(next).not.toBe(ctx);
      expect(next.recipes).not.toBe(ctx.recipes);
    });

    it("throws when a recipe's index is out of range (too high)", () => {
      const ctx = makeEmptyRecipeContext();
      const bad = makeEmptyRecipe(0);
      bad.index = ctx.recipes.length;
      expect(() => makeUpdatedRecipeContext(ctx, [bad])).toThrow(/out of range/);
    });

    it("throws when a recipe's index is negative", () => {
      const ctx = makeEmptyRecipeContext();
      const bad = makeEmptyRecipe(0);
      bad.index = -1;
      expect(() => makeUpdatedRecipeContext(ctx, [bad])).toThrow(/out of range/);
    });

    it("is a no-op when called with an empty updates array", () => {
      const ctx = makeEmptyRecipeContext();
      const next = makeUpdatedRecipeContext(ctx, []);
      expect(next.recipes).toEqual(ctx.recipes);
    });
  });

  // ---- SciCreamRecipe.calculate_composition -----------------------------------------------------

  describe("SciCreamRecipe.calculate_composition", () => {
    let recipe: Recipe;

    beforeEach(() => {
      vi.clearAllMocks();
      recipe = makeEmptyRecipeContext().recipes[0];
    });

    it("should return a Composition object", () => {
      const result = makeSciCreamRecipe(recipe).calculate_composition();
      expect(result).toBeInstanceOf(Composition);
    });
  });

  // ---- SciCreamRecipe.calculate_mix_properties --------------------------------------------------

  describe("SciCreamRecipe.calculate_mix_properties", () => {
    let recipe: Recipe;

    beforeEach(() => {
      vi.clearAllMocks();
      recipe = makeEmptyRecipeContext().recipes[0];
    });

    it("should return a MixProperties object", () => {
      const result = makeSciCreamRecipe(recipe).calculate_mix_properties();
      expect(result).toBeInstanceOf(MixProperties);
    });
  });

  // ---- makeUpdatedRecipeFromStore ---------------------------------------------------------------

  describe("makeUpdatedRecipeFromStore", () => {
    let recipe: Recipe;
    let resources: WasmResources;

    beforeEach(() => {
      resources = makeWasmResourcesFromEmbeddedData();
      recipe = makeEmptyRecipeContext().recipes[0];
    });

    it("should not throw when pasting into a slot that already has a valid ingredient", () => {
      recipe = makeUpdatedRecipeFromStore(
        recipe,
        { name: "", serializedRows: "Fructose\t100" },
        resources,
      );
      expect(recipe.ingredientRows[0].name).toBe("Fructose");

      expect(() => {
        recipe = makeUpdatedRecipeFromStore(
          recipe,
          { name: "", serializedRows: "Whole Milk\t100" },
          resources,
        );
      }).not.toThrow();

      expect(recipe.ingredientRows[0].name).toBe("Whole Milk");
    });

    it("propagates the store's savedRef onto the resulting recipe", () => {
      const result = makeUpdatedRecipeFromStore(
        recipe,
        {
          name: "Loaded",
          serializedRows: "Whole Milk\t100",
          savedRef: { recipeId: 7, versionNumber: 3 },
        },
        resources,
      );
      expect(result.savedRef).toEqual({ recipeId: 7, versionNumber: 3 });
    });

    it("captures a fresh baseline when loading a saved-recipe store (savedRef set)", () => {
      const result = makeUpdatedRecipeFromStore(
        recipe,
        {
          name: "Loaded",
          serializedRows: "Whole Milk\t100",
          savedRef: { recipeId: 7, versionNumber: 1 },
        },
        resources,
      );
      expect(result.baseline).toBeDefined();
      expect(isRecipeDirty(result)).toBe(false);
    });

    it("keeps the store's own baseline instead of recapturing from the stored rows", () => {
      const loaded = makeUpdatedRecipeFromStore(
        recipe,
        {
          name: "Loaded",
          serializedRows: "Whole Milk\t100",
          savedRef: { recipeId: 7, versionNumber: 1 },
        },
        resources,
      );

      // A store persisted mid-edit: rows diverge from the baseline it carries.
      const result = makeUpdatedRecipeFromStore(
        recipe,
        {
          name: "Loaded",
          serializedRows: "Whole Milk\t250",
          savedRef: { recipeId: 7, versionNumber: 1 },
          baseline: loaded.baseline,
        },
        resources,
      );

      expect(result.baseline).toEqual(loaded.baseline);
      expect(isRecipeDirty(result)).toBe(true);
    });

    it("ignores a stray baseline on an anonymous store (no savedRef)", () => {
      const result = makeUpdatedRecipeFromStore(
        recipe,
        {
          name: "Anon",
          serializedRows: "Whole Milk\t250",
          baseline: { name: "Anon", serializedRows: "Whole Milk\t100" },
        },
        resources,
      );
      expect(result.baseline).toBeUndefined();
      expect(isRecipeDirty(result)).toBe(false);
    });

    it("leaves baseline undefined for an anonymous store (no savedRef)", () => {
      const result = makeUpdatedRecipeFromStore(
        recipe,
        { name: "Anon", serializedRows: "Whole Milk\t100" },
        resources,
      );
      expect(result.savedRef).toBeUndefined();
      expect(result.baseline).toBeUndefined();
      expect(isRecipeDirty(result)).toBe(false);
    });

    it("restores the locked flag onto the rows named in the store's lockedRows", () => {
      const result = makeUpdatedRecipeFromStore(
        recipe,
        { name: "Locked", serializedRows: "Whole Milk\t100\nSucrose\t20", lockedRows: [1] },
        resources,
      );
      expect(result.ingredientRows[0].locked).toBe(false);
      expect(result.ingredientRows[1].locked).toBe(true);
    });

    it("clears locks when the store carries no lockedRows (e.g. a fresh paste)", () => {
      recipe.ingredientRows[0].locked = true;
      const result = makeUpdatedRecipeFromStore(
        recipe,
        { name: "", serializedRows: "Whole Milk\t100" },
        resources,
      );
      expect(result.ingredientRows[0].locked).toBe(false);
    });

    it("keeps unsaved edits dirty across a store round-trip (reload)", () => {
      const loaded = makeUpdatedRecipeFromStore(
        recipe,
        {
          name: "Loaded",
          serializedRows: "Whole Milk\t100",
          savedRef: { recipeId: 7, versionNumber: 1 },
        },
        resources,
      );
      expect(isRecipeDirty(loaded)).toBe(false);

      const edited = makeUpdatedRecipe(
        loaded,
        { rows: [makeUpdatedRow(loaded.ingredientRows[0], "Whole Milk", "250", resources)] },
        resources,
      );
      expect(isRecipeDirty(edited)).toBe(true);

      const reloaded = makeUpdatedRecipeFromStore(
        makeEmptyRecipeContext().recipes[0],
        stringifyRecipeToStore(edited),
        resources,
      );
      expect(isRecipeDirty(reloaded)).toBe(true);
      expect(reloaded.baseline?.serializedRows).toBe(loaded.baseline?.serializedRows);
    });

    it("re-reads clean after a save recaptures the baseline", () => {
      const loaded = makeUpdatedRecipeFromStore(
        recipe,
        {
          name: "Loaded",
          serializedRows: "Whole Milk\t100",
          savedRef: { recipeId: 7, versionNumber: 1 },
        },
        resources,
      );

      const edited = makeUpdatedRecipe(
        loaded,
        { rows: [makeUpdatedRow(loaded.ingredientRows[0], "Whole Milk", "250", resources)] },
        resources,
      );
      const saved = withRecipeIdentity(edited, { recipeId: 7, versionNumber: 2 });

      const reloaded = makeUpdatedRecipeFromStore(
        makeEmptyRecipeContext().recipes[0],
        stringifyRecipeToStore(saved),
        resources,
      );
      expect(isRecipeDirty(reloaded)).toBe(false);
      expect(reloaded.savedRef).toEqual({ recipeId: 7, versionNumber: 2 });
    });
  });

  // ---- Baseline + dirty + identity helpers --------------------------------------------------------

  describe("makeRecipeBaseline", () => {
    it("captures the current name, serialized rows, and evaporation", () => {
      const recipe = makeEmptyRecipeContext().recipes[0];
      recipe.name = "My Recipe";
      recipe.ingredientRows[0].name = "Whole Milk";
      recipe.ingredientRows[0].quantity = 100;
      recipe.evaporation = 10;

      const baseline = makeRecipeBaseline(recipe);
      expect(baseline.name).toBe("My Recipe");
      expect(baseline.serializedRows).toContain("Whole Milk\t100");
      expect(baseline.evaporation).toBe(recipe.evaporation);
    });
  });

  describe("isRecipeDirty", () => {
    let recipe: Recipe;

    beforeEach(() => {
      recipe = makeEmptyRecipeContext().recipes[0];
      recipe.name = "Loaded Recipe";
      recipe.ingredientRows[0].name = "Whole Milk";
      recipe.ingredientRows[0].quantity = 500;
      recipe.evaporation = 10;
    });

    it("returns false when baseline is undefined (anonymous recipe)", () => {
      expect(recipe.baseline).toBeUndefined();
      expect(isRecipeDirty(recipe)).toBe(false);
    });

    it("returns false when current state matches baseline", () => {
      recipe.baseline = makeRecipeBaseline(recipe);
      expect(isRecipeDirty(recipe)).toBe(false);
    });

    it("returns true when the name differs from baseline", () => {
      recipe.baseline = makeRecipeBaseline(recipe);
      recipe.name = "Loaded Recipe (edited)";
      expect(isRecipeDirty(recipe)).toBe(true);
    });

    it("returns true when an ingredient row differs from baseline", () => {
      recipe.baseline = makeRecipeBaseline(recipe);
      recipe.ingredientRows[0].quantity = 600;
      expect(isRecipeDirty(recipe)).toBe(true);
    });

    it("returns true when evaporation differs from baseline", () => {
      recipe.baseline = makeRecipeBaseline(recipe);
      recipe.evaporation = 15;
      expect(isRecipeDirty(recipe)).toBe(true);
    });

    it("returns true when a row is added beyond baseline", () => {
      recipe.baseline = makeRecipeBaseline(recipe);
      recipe.ingredientRows[1].name = "Sucrose";
      recipe.ingredientRows[1].quantity = 100;
      expect(isRecipeDirty(recipe)).toBe(true);
    });

    it("returns true for undefined evaporation from non-zero baseline", () => {
      recipe.baseline = makeRecipeBaseline(recipe);
      recipe.evaporation = undefined;
      expect(isRecipeDirty(recipe)).toBe(true);
    });

    it("returns true for non-zero evaporation from undefined baseline", () => {
      recipe.evaporation = undefined;
      recipe.baseline = makeRecipeBaseline(recipe);
      recipe.evaporation = 5;
      expect(isRecipeDirty(recipe)).toBe(true);
    });

    it("returns false for zero evaporation from undefined baseline", () => {
      recipe.evaporation = undefined;
      recipe.baseline = makeRecipeBaseline(recipe);
      recipe.evaporation = 0;
      expect(isRecipeDirty(recipe)).toBe(false);
    });
  });

  describe("isRecipeRenamed", () => {
    let recipe: Recipe;

    beforeEach(() => {
      recipe = makeEmptyRecipeContext().recipes[0];
      recipe.name = "Original";
    });

    it("returns false when baseline is undefined", () => {
      expect(isRecipeRenamed(recipe)).toBe(false);
    });

    it("returns false when the name matches baseline", () => {
      recipe.baseline = makeRecipeBaseline(recipe);
      expect(isRecipeRenamed(recipe)).toBe(false);
    });

    it("returns true when the name differs from baseline", () => {
      recipe.baseline = makeRecipeBaseline(recipe);
      recipe.name = "Renamed";
      expect(isRecipeRenamed(recipe)).toBe(true);
    });

    it("returns true even when only the name changed (rows still match baseline)", () => {
      recipe.ingredientRows[0].name = "Whole Milk";
      recipe.ingredientRows[0].quantity = 100;
      recipe.baseline = makeRecipeBaseline(recipe);
      recipe.name = "Renamed";
      expect(isRecipeRenamed(recipe)).toBe(true);
    });
  });

  describe("clearRecipeIdentity", () => {
    it("strips savedRef and baseline; preserves other fields", () => {
      const recipe = makeEmptyRecipeContext().recipes[0];
      recipe.name = "Loaded";
      recipe.ingredientRows[0].name = "Whole Milk";
      recipe.ingredientRows[0].quantity = 100;
      recipe.savedRef = { recipeId: 7, versionNumber: 2 };
      recipe.baseline = makeRecipeBaseline(recipe);

      const cleared = clearRecipeIdentity(recipe);
      expect(cleared.savedRef).toBeUndefined();
      expect(cleared.baseline).toBeUndefined();
      expect(cleared.name).toBe("Loaded");
      expect(cleared.ingredientRows[0].name).toBe("Whole Milk");
    });

    it("returns a new object (does not mutate the input)", () => {
      const recipe = makeEmptyRecipeContext().recipes[0];
      recipe.savedRef = { recipeId: 7, versionNumber: 1 };
      clearRecipeIdentity(recipe);
      expect(recipe.savedRef).toEqual({ recipeId: 7, versionNumber: 1 });
    });
  });

  describe("withRecipeIdentity", () => {
    it("sets savedRef and captures a fresh baseline reflecting current state", () => {
      const recipe = makeEmptyRecipeContext().recipes[0];
      recipe.name = "Newly Saved";
      recipe.ingredientRows[0].name = "Whole Milk";
      recipe.ingredientRows[0].quantity = 100;

      const next = withRecipeIdentity(recipe, { recipeId: 42, versionNumber: 1 });
      expect(next.savedRef).toEqual({ recipeId: 42, versionNumber: 1 });
      expect(next.baseline?.name).toBe("Newly Saved");
      expect(next.baseline?.serializedRows).toContain("Whole Milk\t100");
    });

    it("leaves the resulting recipe clean (not dirty)", () => {
      const recipe = makeEmptyRecipeContext().recipes[0];
      recipe.name = "Newly Saved";
      recipe.ingredientRows[0].name = "Whole Milk";
      recipe.ingredientRows[0].quantity = 100;

      const next = withRecipeIdentity(recipe, { recipeId: 42, versionNumber: 1 });
      expect(isRecipeDirty(next)).toBe(false);
    });

    it("returns a new object (does not mutate the input)", () => {
      const recipe = makeEmptyRecipeContext().recipes[0];
      withRecipeIdentity(recipe, { recipeId: 7, versionNumber: 1 });
      expect(recipe.savedRef).toBeUndefined();
      expect(recipe.baseline).toBeUndefined();
    });
  });

  describe("stringifyRecipeToStore", () => {
    it("includes the savedRef when set", () => {
      const recipe = makeEmptyRecipeContext().recipes[0];
      recipe.name = "Loaded";
      recipe.ingredientRows[0].name = "Whole Milk";
      recipe.ingredientRows[0].quantity = 100;
      recipe.savedRef = { recipeId: 7, versionNumber: 2 };

      const store = stringifyRecipeToStore(recipe);
      expect(store.name).toBe("Loaded");
      expect(store.savedRef).toEqual({ recipeId: 7, versionNumber: 2 });
      expect(store.serializedRows).toContain("Whole Milk\t100");
    });

    it("includes the baseline when set", () => {
      const recipe = makeEmptyRecipeContext().recipes[0];
      recipe.name = "Loaded";
      recipe.ingredientRows[0].name = "Whole Milk";
      recipe.ingredientRows[0].quantity = 100;
      recipe.savedRef = { recipeId: 7, versionNumber: 2 };
      recipe.baseline = makeRecipeBaseline(recipe);

      expect(stringifyRecipeToStore(recipe).baseline).toEqual(recipe.baseline);
    });

    it("keeps the baseline pinned to the saved version once the rows are edited", () => {
      const recipe = makeEmptyRecipeContext().recipes[0];
      recipe.name = "Loaded";
      recipe.ingredientRows[0].name = "Whole Milk";
      recipe.ingredientRows[0].quantity = 100;
      recipe.savedRef = { recipeId: 7, versionNumber: 2 };
      recipe.baseline = makeRecipeBaseline(recipe);

      recipe.ingredientRows[0].quantity = 250;

      const store = stringifyRecipeToStore(recipe);
      expect(store.serializedRows).toContain("Whole Milk\t250");
      expect(store.baseline?.serializedRows).toContain("Whole Milk\t100");
    });

    it("omits the baseline key entirely for anonymous recipes", () => {
      const recipe = makeEmptyRecipeContext().recipes[0];
      recipe.ingredientRows[0].name = "Whole Milk";
      recipe.ingredientRows[0].quantity = 100;

      expect("baseline" in stringifyRecipeToStore(recipe)).toBe(false);
    });

    it("omits the savedRef key entirely for anonymous recipes", () => {
      const recipe = makeEmptyRecipeContext().recipes[0];
      recipe.name = "Anon";
      recipe.ingredientRows[0].name = "Whole Milk";
      recipe.ingredientRows[0].quantity = 100;

      const store = stringifyRecipeToStore(recipe);
      expect("savedRef" in store).toBe(false);
    });

    it("records locked row indices in lockedRows, and keeps them out of serializedRows", () => {
      const recipe = makeEmptyRecipeContext().recipes[0];
      recipe.ingredientRows[0].name = "Whole Milk";
      recipe.ingredientRows[0].quantity = 100;
      recipe.ingredientRows[2].name = "Sucrose";
      recipe.ingredientRows[2].quantity = 20;
      recipe.ingredientRows[2].locked = true;

      const store = stringifyRecipeToStore(recipe);
      expect(store.lockedRows).toEqual([2]);
      expect(store.serializedRows).not.toMatch(/lock/i);
    });

    it("omits the lockedRows key entirely when no rows are locked", () => {
      const recipe = makeEmptyRecipeContext().recipes[0];
      recipe.ingredientRows[0].name = "Whole Milk";
      recipe.ingredientRows[0].quantity = 100;

      const store = stringifyRecipeToStore(recipe);
      expect("lockedRows" in store).toBe(false);
    });

    it("records evaporation as a sidecar, keeping it out of serializedRows", () => {
      const recipe = makeEmptyRecipeContext().recipes[0];
      recipe.ingredientRows[0].name = "Whole Milk";
      recipe.ingredientRows[0].quantity = 1000;
      recipe.evaporation = 150;

      const store = stringifyRecipeToStore(recipe);
      expect(store.evaporation).toBe(150);
      expect(store.serializedRows).not.toMatch(/150/);
    });

    it("omits the evaporation key when there is none (undefined or zero)", () => {
      const recipe = makeEmptyRecipeContext().recipes[0];
      recipe.ingredientRows[0].name = "Whole Milk";
      recipe.ingredientRows[0].quantity = 1000;

      expect("evaporation" in stringifyRecipeToStore(recipe)).toBe(false);
      recipe.evaporation = 0;
      expect("evaporation" in stringifyRecipeToStore(recipe)).toBe(false);
    });
  });

  // ---- effectiveMixTotal -------------------------------------------------------------------------

  describe("effectiveMixTotal", () => {
    let recipe: Recipe;

    beforeEach(() => {
      recipe = makeEmptyRecipeContext().recipes[0];
      recipe.mixTotal = 1000;
    });

    it("returns undefined for an empty recipe (no mixTotal)", () => {
      recipe.mixTotal = undefined;
      expect(effectiveMixTotal(recipe)).toBeUndefined();
    });

    it("returns mixTotal unchanged when there is no evaporation", () => {
      expect(effectiveMixTotal(recipe)).toBe(1000);
    });

    it("subtracts evaporated water from the ingredient sum (the final mix yield)", () => {
      recipe.evaporation = 150;
      expect(effectiveMixTotal(recipe)).toBe(850);
    });
  });

  // ---- makeUpdatedRecipe (evaporation) ----------------------------------------------------------

  describe("makeUpdatedRecipe evaporation handling", () => {
    let recipe: Recipe;
    let resources: WasmResources;

    beforeEach(() => {
      resources = makeWasmResourcesFromEmbeddedData();
      recipe = makeUpdatedRecipeFromStore(
        makeEmptyRecipeContext().recipes[0],
        { name: "", serializedRows: "Whole Milk\t1000" },
        resources,
      );
    });

    it("applies a new evaporation value and recomputes the post-evaporation composition", () => {
      const waterBefore = recipe.mixProperties.get_comp(CompKey.Water);

      const updated = makeUpdatedRecipe(recipe, { evaporation: 150 }, resources);

      expect(updated.evaporation).toBe(150);
      // Removing water concentrates the mix, so per-100g water drops.
      expect(updated.mixProperties.get_comp(CompKey.Water)).toBeLessThan(waterBefore);
    });

    it("leaves evaporation and mix properties untouched when the key is absent", () => {
      const withEvap = makeUpdatedRecipe(recipe, { evaporation: 150 }, resources);
      const renamed = makeUpdatedRecipe(withEvap, { name: "Renamed" }, resources);

      expect(renamed.evaporation).toBe(150);
      // No evaporation or row change, so the mix-properties object is reused, not recomputed.
      expect(renamed.mixProperties).toBe(withEvap.mixProperties);
    });

    it("clears evaporation when set to 0 and recomputes", () => {
      // Read the baseline before updating: makeUpdatedRecipe frees the input's old mix properties.
      const baselineWater = recipe.mixProperties.get_comp(CompKey.Water);

      const withEvap = makeUpdatedRecipe(recipe, { evaporation: 150 }, resources);
      expect(withEvap.mixProperties.get_comp(CompKey.Water)).toBeLessThan(baselineWater);

      const cleared = makeUpdatedRecipe(withEvap, { evaporation: 0 }, resources);
      expect(cleared.evaporation).toBe(0);
      expect(cleared.mixProperties.get_comp(CompKey.Water)).toBeCloseTo(baselineWater, 6);
    });

    it("records `mixError` and empties mix properties when evaporation exceeds available water", () => {
      // 1000 g of Whole Milk holds ~880 g of water; removing 950 g is impossible.
      const updated = makeUpdatedRecipe(recipe, { evaporation: 950 }, resources);

      expect(updated.evaporation).toBe(950);
      expect(updated.mixError).toMatch(/invalid evaporation/i);
      // Reset to a fresh, empty MixProperties — not the concentrated milk composition.
      const empty = new MixProperties();
      expect(updated.mixProperties).toBeInstanceOf(MixProperties);
      expect(updated.mixProperties.get_comp(CompKey.Water)).toBe(empty.get_comp(CompKey.Water));
      expect(updated.mixProperties.get_comp(CompKey.TotalSolids)).toBe(
        empty.get_comp(CompKey.TotalSolids),
      );
    });

    it("clears `mixError` once evaporation returns to a valid amount", () => {
      const errored = makeUpdatedRecipe(recipe, { evaporation: 950 }, resources);
      expect(errored.mixError).toBeDefined();

      const recovered = makeUpdatedRecipe(errored, { evaporation: 100 }, resources);
      expect(recovered.mixError).toBeUndefined();
      expect(recovered.mixProperties.get_comp(CompKey.Water)).toBeLessThan(100);
    });
  });

  // ---- makeUpdatedRecipeFromStore (evaporation round-trip) ---------------------------------------

  describe("makeUpdatedRecipeFromStore evaporation", () => {
    let resources: WasmResources;

    beforeEach(() => {
      resources = makeWasmResourcesFromEmbeddedData();
    });

    it("restores the stored evaporation onto the recipe", () => {
      const result = makeUpdatedRecipeFromStore(
        makeEmptyRecipeContext().recipes[0],
        { name: "Evap", serializedRows: "Whole Milk\t1000", evaporation: 150 },
        resources,
      );
      expect(result.evaporation).toBe(150);
    });

    it("clears evaporation when the store has none (e.g. a fresh paste)", () => {
      const withEvap = makeUpdatedRecipeFromStore(
        makeEmptyRecipeContext().recipes[0],
        { name: "Evap", serializedRows: "Whole Milk\t1000", evaporation: 150 },
        resources,
      );
      const pasted = makeUpdatedRecipeFromStore(
        withEvap,
        { name: "", serializedRows: "Whole Milk\t1000" },
        resources,
      );
      expect(pasted.evaporation).toBe(0);
    });
  });
});

// ---------------------------------------------------------------------------
// Row order: add, remove, and move rows
// ---------------------------------------------------------------------------

describe("Row order helpers", () => {
  let resources: WasmResources;
  let recipe: Recipe;

  /** Fill the recipe's leading slots with the given names, 100 g each, resolved to ingredients */
  function fill(names: string[]) {
    const rows = names.map((name, idx) =>
      makeUpdatedRow(recipe.ingredientRows[idx], name, "100", resources),
    );
    recipe = makeUpdatedRecipe(recipe, { rows }, resources);
  }

  /** The recipe after applying `updates` to it */
  const apply = (updates: Parameters<typeof makeUpdatedRecipe>[1]) =>
    makeUpdatedRecipe(recipe, updates, resources);

  /** Names of the filled rows, in order */
  const namesOf = (r: Recipe) => filledRows(r).map((row) => row.name);

  beforeEach(() => {
    resources = makeWasmResourcesFromEmbeddedData();
    recipe = makeEmptyRecipe(0);
  });

  describe("makeBlankRow", () => {
    it("gives each blank row its slot and a key no other row has", () => {
      const a = makeBlankRow(3);
      const b = makeBlankRow(3);
      expect(a).toMatchObject({ index: 3, name: "", quantity: undefined, ingredient: undefined });
      expect(a.key).toBeDefined();
      expect(a.key).not.toBe(b.key);
    });

    it("gives every row of an empty recipe its own key", () => {
      const keys = new Set(recipe.ingredientRows.map((row) => row.key));
      expect(keys.size).toBe(RECIPE_TOTAL_ROWS);
    });
  });

  describe("filledRows and isRecipeFull", () => {
    it("lists the filled rows in slot order, skipping gaps", () => {
      recipe.ingredientRows[4].name = "Sucrose";
      recipe.ingredientRows[1].name = "Whole Milk";
      recipe.ingredientRows[2].quantity = 0;
      expect(filledRows(recipe).map((row) => row.index)).toEqual([1, 2, 4]);
    });

    it("reads a recipe as full only once every slot is filled", () => {
      recipe.ingredientRows.forEach((row) => (row.name = "Whole Milk"));
      expect(isRecipeFull(recipe)).toBe(true);
      recipe.ingredientRows[7].name = "";
      expect(isRecipeFull(recipe)).toBe(false);
    });
  });

  describe("makeRowOrderUpdates", () => {
    it("packs the rows into the leading slots, re-indexed, keeping their keys", () => {
      recipe.ingredientRows[2].name = "Sucrose";
      recipe.ingredientRows[5].name = "Whole Milk";
      const [sucrose, milk] = filledRows(recipe);

      const updated = apply(makeRowOrderUpdates(recipe, [milk, sucrose]));

      expect(updated.ingredientRows[0]).toMatchObject({
        index: 0,
        name: "Whole Milk",
        key: milk.key,
      });
      expect(updated.ingredientRows[1]).toMatchObject({
        index: 1,
        name: "Sucrose",
        key: sucrose.key,
      });
      expect(updated.ingredientRows.slice(2).every((row) => !isRowFilled(row))).toBe(true);
      updated.ingredientRows.forEach((row, idx) => expect(row.index).toBe(idx));
    });

    it("keeps blank slots that are already in place as they are", () => {
      fill(["Whole Milk"]);
      const updates = makeRowOrderUpdates(recipe, filledRows(recipe));
      expect(updates.rows?.[5]).toBe(recipe.ingredientRows[5]);
    });

    it("refuses more rows than the recipe has slots", () => {
      const rows = Array.from({ length: RECIPE_TOTAL_ROWS + 1 }, (_, idx) => makeBlankRow(idx));
      expect(() => makeRowOrderUpdates(recipe, rows)).toThrow();
    });
  });

  describe("makeMovedRowUpdates", () => {
    beforeEach(() => fill(["Whole Milk", "Whipping Cream", "Sucrose", "Dextrose"]));

    it("moves a row down, shifting the rows between up", () => {
      const updated = apply(makeMovedRowUpdates(recipe, 0, 2));
      expect(namesOf(updated)).toEqual(["Whipping Cream", "Sucrose", "Whole Milk", "Dextrose"]);
    });

    it("moves a row up, shifting the rows between down", () => {
      const updated = apply(makeMovedRowUpdates(recipe, 3, 1));
      expect(namesOf(updated)).toEqual(["Whole Milk", "Dextrose", "Whipping Cream", "Sucrose"]);
    });

    it("carries the row's grams, lock, ingredient and key with it", () => {
      recipe.ingredientRows[0].locked = true;
      recipe.ingredientRows[0].quantity = 250;
      const { key, ingredient } = recipe.ingredientRows[0];

      const moved = apply(makeMovedRowUpdates(recipe, 0, 3)).ingredientRows[3];

      expect(moved).toMatchObject({ name: "Whole Milk", quantity: 250, locked: true, key });
      expect(moved.ingredient).toBe(ingredient);
    });

    it("keeps the mix total, as a move changes no amount", () => {
      expect(apply(makeMovedRowUpdates(recipe, 1, 2)).mixTotal).toBe(400);
    });

    it("refuses a position outside the filled rows", () => {
      expect(() => makeMovedRowUpdates(recipe, 0, 4)).toThrow();
      expect(() => makeMovedRowUpdates(recipe, -1, 0)).toThrow();
    });
  });

  describe("makeRemovedRowUpdates", () => {
    beforeEach(() => fill(["Whole Milk", "Whipping Cream", "Sucrose"]));

    it("removes the row and shifts the rows below it up", () => {
      const updated = apply(makeRemovedRowUpdates(recipe, 1));
      expect(namesOf(updated)).toEqual(["Whole Milk", "Sucrose"]);
      expect(updated.ingredientRows[1].index).toBe(1);
      expect(updated.mixTotal).toBe(200);
    });

    it("frees the removed row's ingredient", () => {
      const ingredient = recipe.ingredientRows[2].ingredient!;
      const free = vi.spyOn(ingredient, "free");
      makeRemovedRowUpdates(recipe, 2);
      expect(free).toHaveBeenCalledOnce();
    });

    it("refuses a position outside the filled rows", () => {
      expect(() => makeRemovedRowUpdates(recipe, 3)).toThrow();
    });
  });

  describe("makeInsertedRowUpdates", () => {
    it("appends a resolved row at the end with no grams", () => {
      fill(["Whole Milk"]);
      const updates = makeInsertedRowUpdates(recipe, 1, { name: "Sucrose" }, resources);
      const updated = apply(updates);

      expect(namesOf(updated)).toEqual(["Whole Milk", "Sucrose"]);
      expect(updated.ingredientRows[1].quantity).toBeUndefined();
      expect(updated.ingredientRows[1].ingredient?.name).toBe("Sucrose");
      expect(updated.ingredientRows[1].key).toBeDefined();
    });

    it("inserts a row with its grams and lock, shifting the rows from there down", () => {
      fill(["Whole Milk", "Sucrose"]);
      const line = { name: "Whipping Cream", quantity: 120, locked: true };
      const updated = apply(makeInsertedRowUpdates(recipe, 1, line, resources));

      expect(namesOf(updated)).toEqual(["Whole Milk", "Whipping Cream", "Sucrose"]);
      expect(updated.ingredientRows[1]).toMatchObject({ quantity: 120, locked: true });
      expect(updated.mixTotal).toBe(320);
    });

    it("keeps a name that is not an ingredient, unresolved, as a paste does", () => {
      const updated = apply(makeInsertedRowUpdates(recipe, 0, { name: "Mystery" }, resources));
      expect(updated.ingredientRows[0]).toMatchObject({ name: "Mystery", ingredient: undefined });
    });

    it("refuses to insert into a full recipe, or past the filled rows", () => {
      fill(["Whole Milk"]);
      expect(() => makeInsertedRowUpdates(recipe, 2, { name: "Sucrose" }, resources)).toThrow();

      recipe.ingredientRows.forEach((row) => (row.name ||= "Sucrose"));
      expect(() => makeInsertedRowUpdates(recipe, 0, { name: "Salt" }, resources)).toThrow();
    });
  });
});

describe("ingredientInStore and addIngredientToStore", () => {
  const empty: RecipeStore = { name: "", serializedRows: "" };
  const fullRows = Array.from({ length: RECIPE_TOTAL_ROWS }, (_, idx) => `Ing ${idx}\t10`);

  it("adds an ingredient to an empty recipe as a row with no quantity", () => {
    const store = addIngredientToStore(empty, "Whole Milk");
    expect(parseRecipeString(store.serializedRows)).toEqual([["Whole Milk", ""]]);
    expect(ingredientInStore(store, "Whole Milk")).toBe("present");
  });

  it("adds after the last row, keeping the rows, name and the rest of the store", () => {
    const store: RecipeStore = {
      name: "Vanilla",
      serializedRows: "Ingredient\tQty(g)\nWhole Milk\t500\nSucrose\t",
      lockedRows: [0],
      evaporation: 12,
    };
    const added = addIngredientToStore(store, "Salt");
    expect(parseRecipeString(added.serializedRows)).toEqual([
      ["Whole Milk", "500"],
      ["Sucrose", ""],
      ["Salt", ""],
    ]);
    expect(added).toMatchObject({ name: "Vanilla", lockedRows: [0], evaporation: 12 });
  });

  it("reads a store saved without the header row", () => {
    const store: RecipeStore = { name: "", serializedRows: "Whole Milk\t500" };
    expect(ingredientInStore(store, "Whole Milk")).toBe("present");
    expect(ingredientInStore(store, "Salt")).toBe("absent");
  });

  it("leaves a store that already holds the ingredient as it is", () => {
    const store: RecipeStore = { name: "", serializedRows: "Whole Milk\t500" };
    expect(addIngredientToStore(store, "Whole Milk")).toBe(store);
  });

  it("leaves a store with every row filled as it is", () => {
    const store: RecipeStore = { name: "", serializedRows: fullRows.join("\n") };
    expect(ingredientInStore(store, "Salt")).toBe("full");
    expect(addIngredientToStore(store, "Salt")).toBe(store);
    expect(ingredientInStore(store, "Ing 3")).toBe("present");
  });
});
