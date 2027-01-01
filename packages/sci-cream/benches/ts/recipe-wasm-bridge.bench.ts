import Benchmark from "benchmark";

import {
  getIndependentIngredientSpecByName,
  Bridge,
  new_ingredient_database_seeded_from_embedded_data,
  getMixProperty,
  Priority,
  BalanceTargets,
  getAllNativeBalancingKeys,
  getTypicalBalancingKeys,
  PropKey,
} from "../../dist/index";

import {
  LIGHT_RECIPE,
  makeRecipeLines,
  cloneRecipeLines,
  makeRecipeFromMadeLines,
  makeRecipeFromClonedLines,
  logCycle,
  logFastest,
} from "./util";

const specLines = LIGHT_RECIPE.map(([name, quantity]) => ({
  spec: getIndependentIngredientSpecByName(name as string),
  quantity: quantity as number,
}));

const recipeLines = makeRecipeLines(specLines);
const recipe = makeRecipeFromMadeLines(specLines);
const bridge = new Bridge(new_ingredient_database_seeded_from_embedded_data());

// The `ingredient` getter copies with the same `Clone` as `clone()`, so the two should time alike
const line = recipeLines[0];
const ingredient = line.ingredient;

const mixProps = recipe.calculate_mix_properties();

const priorities = new Map<PropKey, Priority>([
  [PropKey.MilkFat, Priority.High],
  [PropKey.MSNF, Priority.High],
  [PropKey.AbsNetPAC, Priority.Critical],
]);

const native_targets = getAllNativeBalancingKeys()
  .map((key) => [key, getMixProperty(mixProps, key)] as const)
  .map(([key, value]) => [
    key,
    value,
    priorities.has(key) ? priorities.get(key) : Priority.Normal,
  ]) as BalanceTargets;

const typical_targets = getTypicalBalancingKeys().map((key) => [
  key,
  getMixProperty(mixProps, key),
]) as BalanceTargets;

// These benchmarks show that cloning existing RecipeLine instances is much faster (~8x) than making
// new ones from specs, which have to be deserialized. Using an existing Recipe instance is faster
// again than creating a new one from RecipeLines, ~2-3x for cloned lines and ~10x for new ones.

// The new Bridge calls are generally much closer in performance to using an existing Recipe,
// with about ~2x overhead, which is quite reasonable given the flexibility this provides.

const suite = new Benchmark.Suite(
  "Recipe WASM Bridge: make/clone RecipeLines, Recipe, and Bridge calls",
);

suite
  .add("recipeLine.ingredient", () => {
    line.ingredient.free();
  })
  .add("ingredient.clone", () => {
    ingredient.clone().free();
  })
  .add("cloneRecipeLines", () => {
    cloneRecipeLines(recipeLines).forEach((line) => line.free());
  })
  .add("makeRecipeLines", () => {
    makeRecipeLines(specLines).forEach((line) => line.free());
  })
  .add("makeRecipeFromClonedLines", () => {
    makeRecipeFromClonedLines(recipeLines).free();
  })
  .add("makeRecipeFromMadeLines", () => {
    makeRecipeFromMadeLines(specLines).free();
  })
  .add("makeRecipeFromClonedLines.calculate_composition", () => {
    const recipe = makeRecipeFromClonedLines(recipeLines);
    recipe.calculate_composition().free();
    recipe.free();
  })
  .add("makeRecipeFromMadeLines.calculate_composition", () => {
    const recipe = makeRecipeFromMadeLines(specLines);
    recipe.calculate_composition().free();
    recipe.free();
  })
  .add("bridge.calculate_recipe_composition", () => {
    bridge.calculate_recipe_composition(LIGHT_RECIPE).free();
  })
  .add("recipe.calculate_composition", () => {
    recipe.calculate_composition().free();
  })
  .add("makeRecipeFromClonedLines.calculate_mix_properties", () => {
    const recipe = makeRecipeFromClonedLines(recipeLines);
    recipe.calculate_mix_properties().free();
    recipe.free();
  })
  .add("makeRecipeFromMadeLines.calculate_mix_properties", () => {
    const recipe = makeRecipeFromMadeLines(specLines);
    recipe.calculate_mix_properties().free();
    recipe.free();
  })
  .add("bridge.calculate_recipe_mix_properties", () => {
    bridge.calculate_recipe_mix_properties(LIGHT_RECIPE).free();
  })
  .add("recipe.calculate_mix_properties", () => {
    recipe.calculate_mix_properties().free();
  })
  .add("bridge.balance_recipe", () => {
    bridge.balance_recipe(LIGHT_RECIPE, native_targets);
  })
  .add("recipe.balance", () => {
    recipe.balance(native_targets).free();
  })
  .add("bridge.validate_recipe_targets(native_keys)", () => {
    bridge.validate_recipe_targets(LIGHT_RECIPE, native_targets);
  })
  .add("recipe.validate_targets(native_keys)", () => {
    recipe.validate_targets(native_targets);
  })
  .add("bridge.validate_recipe_targets(typical_keys)", () => {
    bridge.validate_recipe_targets(LIGHT_RECIPE, typical_targets);
  })
  .add("recipe.validate_targets(typical_keys)", () => {
    recipe.validate_targets(typical_targets);
  })
  .on("cycle", logCycle)
  .on("complete", logFastest);

export default new Promise<void>((resolve) => {
  suite.on("complete", () => resolve());
  suite.run({ async: false });
});
