import { expect, test } from "vitest";

import {
  CompKey,
  new_ingredient_database_seeded_from_embedded_data,
  RatioKey,
} from "../../dist/index";

import { getWasmEnums } from "./util";

test("Ingredient get_comp and get_ratio read its composition's values", () => {
  const ingredient =
    new_ingredient_database_seeded_from_embedded_data().get_ingredient_by_name("Whole Milk");
  const composition = ingredient.composition;

  for (const key of getWasmEnums(CompKey)) {
    expect(ingredient.get_comp(key)).toBe(composition.get(key));
  }
  for (const key of getWasmEnums(RatioKey)) {
    expect(ingredient.get_ratio(key)).toBe(composition.get_ratio(key));
  }
});
