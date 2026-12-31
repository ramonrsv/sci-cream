import { describe, expect, test } from "vitest";

import { allSpecEntries, isSpecEntryAlias, specEntryName } from "./data.ingredients";
import { type SpecField, type SpecType, specTypes } from "./spec-fields";

/** What `value`, of a spec's JSON, holds that `types`, outermost first, don't say how to show. */
function findUnknown(value: unknown, types: (SpecField | SpecType)[], path: string): string[] {
  const within = [...types];
  for (let last = types[types.length - 1]; "type" in last && last.type !== undefined; ) {
    last = specTypes[last.type];
    within.push(last);
  }

  if (typeof value === "number") {
    const given = (key: "unit" | "basis") => within.some((type) => type[key] !== undefined);
    return (["unit", "basis"] as const)
      .filter((key) => !given(key))
      .map((key) => `${key}: ${path}`);
  }
  if (Array.isArray(value)) {
    // A composite's components, each a `[source, weight]`, whose source is a name or a spec
    return (value as [source: unknown, weight: number][]).flatMap(([source, weight], i) => [
      ...(typeof source === "string"
        ? []
        : findUnknown(source, [...within, specTypes.TaggedSpec], `${path}[${i}]`)),
      ...findUnknown(weight, within, `${path}[${i}]`),
    ]);
  }

  const type = within[within.length - 1];
  if (typeof value === "string")
    return !("values" in type) || type.values?.[value] !== undefined ? [] : [`value: ${path}`];
  if (typeof value !== "object" || value === null) return [];

  return Object.entries(value).flatMap(([name, own]) => {
    const field = type.fields?.[name];
    if (name === "comments") return []; // Not of the spec, but of the data file's entry
    return field === undefined
      ? [`field: ${path}.${name}`]
      : findUnknown(own, [...within, field], `${path}.${name}`);
  });
}

describe("specTypes", () => {
  test("says how to show everything in the built-in entries' specs", () => {
    const unknown = allSpecEntries.flatMap((entry) => {
      const type = isSpecEntryAlias(entry) ? specTypes.AliasSpec : specTypes.IngredientSpec;
      return findUnknown(entry, [type], specEntryName(entry));
    });
    expect(allSpecEntries.length).toBeGreaterThan(0);
    expect(unknown).toEqual([]);
  });

  test("gives a field its label, unit, basis, and default", () => {
    const { unit, basis, fields } = specTypes.DairyLabelSpec;
    expect([unit, basis]).toEqual(["g", "serving"]);
    expect(fields?.total_fat).toEqual({ label: "Total fat", type: "Unit" });
    expect(fields?.sucrose).toEqual({ label: "Sucrose", default: 0 });
    expect(fields?.energy).toMatchObject({ label: "Energy", unit: "kcal" });
    expect(fields?.energy.defaultText).toBeTypeOf("string");
  });

  test("names only types that it has", () => {
    /** The types of `fields`, and of theirs. */
    const typesIn = (fields: SpecType["fields"] = {}): string[] =>
      Object.values(fields).flatMap(({ type, fields }) => [
        ...(type ? [type] : []),
        ...typesIn(fields),
      ]);
    const missing = Object.values(specTypes)
      .flatMap(({ fields }) => typesIn(fields))
      .filter((type) => !Object.hasOwn(specTypes, type));
    expect(missing).toEqual([]);
  });
});
