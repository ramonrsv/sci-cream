import { expect, test } from "vitest";

import {
  MixProperties,
  getMixProperty,
  new_ingredient_database_seeded_from_embedded_data,
  PropKey,
} from "../../dist/index";

test("MixProperties NaN values", () => {
  {
    const mixProperties = new MixProperties();

    expect(getMixProperty(mixProperties, PropKey.Water)).toBe(100);
    expect(getMixProperty(mixProperties, PropKey.TotalSolids)).toBe(0);
    expect(getMixProperty(mixProperties, PropKey.TotalFats)).toBe(0);
    expect(getMixProperty(mixProperties, PropKey.EmulsifiersPerFat)).toBe(NaN);
    expect(getMixProperty(mixProperties, PropKey.StabilizersPerWater)).toBe(0);
    expect(getMixProperty(mixProperties, PropKey.AbsPAC)).toBe(0);
  }

  {
    const db = new_ingredient_database_seeded_from_embedded_data();
    const mixProperties = new MixProperties();
    mixProperties.composition = db.get_ingredient_by_name("Sucrose").composition;

    expect(getMixProperty(mixProperties, PropKey.Water)).toBe(0);
    expect(getMixProperty(mixProperties, PropKey.TotalSolids)).toBe(100);
    expect(getMixProperty(mixProperties, PropKey.TotalFats)).toBe(0);
    expect(getMixProperty(mixProperties, PropKey.EmulsifiersPerFat)).toBe(NaN);
    expect(getMixProperty(mixProperties, PropKey.StabilizersPerWater)).toBe(NaN);
    expect(getMixProperty(mixProperties, PropKey.AbsPAC)).toBe(NaN);
  }
});
