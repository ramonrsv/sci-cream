import Benchmark from "benchmark";

import { getIndependentIngredientSpecByName, into_ingredient_from_spec } from "../../dist/index";

import { logCycle, logFastest } from "./util";

const suite = new Benchmark.Suite("into_ingredient_from_spec");

const ingredientSpecs = [
  "Dark Rum",
  "Baileys Irish Cream",
  "70% Dark Chocolate",
  "Cocoa Powder, 10% Fat",
  "3.25% Milk",
  "Leanfit Sport Whey Isolate",
].map((name) => getIndependentIngredientSpecByName(name));

const darkRumSpec = getIndependentIngredientSpecByName("Dark Rum");
const wheyIsolateSpec = getIndependentIngredientSpecByName("Leanfit Sport Whey Isolate");

suite
  .add("into_ingredient_from_spec, single (Dark Rum)", () => {
    into_ingredient_from_spec(darkRumSpec).free();
  })
  .add("into_ingredient_from_spec, single (Whey Isolate)", () => {
    into_ingredient_from_spec(wheyIsolateSpec).free();
  })
  .add("into_ingredient_from_spec, multiple", () => {
    ingredientSpecs.forEach((spec) => into_ingredient_from_spec(spec).free());
  })
  .on("cycle", logCycle)
  .on("complete", logFastest);

export default new Promise<void>((resolve) => {
  suite.on("complete", () => resolve());
  suite.run({ async: false });
});
