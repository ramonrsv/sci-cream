import { describe, expect, test } from "vitest";

import { type Schema, specTypesOf } from "./spec-fields";

/** The types of a schema that defines `definitions`. */
const typesOf = (definitions: Record<string, Schema>) => specTypesOf({ definitions });

/** A field's schema, a reference to the type called `name`. */
const ref = (name: string): Schema => ({ allOf: [{ $ref: `#/definitions/${name}` }] });

describe("specTypesOf", () => {
  test("keeps each field's annotations and type, and drops the rest", () => {
    const fat = { type: "number", description: "Fat content", "x-label": "Fat", default: 0 };
    const pod = { "x-label": "POD", "x-unit": null, "x-default": "Worked out", ...ref("Unit") };
    expect(
      typesOf({
        Spec: { "x-unit": "g", "x-basis": "serving", properties: { fat, pod } },
        Unit: { properties: { ml: { "x-label": "Volume", "x-unit": "ml" } } },
      }),
    ).toEqual({
      Spec: {
        unit: "g",
        basis: "serving",
        fields: {
          fat: { label: "Fat", default: 0 },
          pod: { label: "POD", unit: null, defaultText: "Worked out", type: "Unit" },
        },
      },
      Unit: { fields: { ml: { label: "Volume", unit: "ml" } } },
    });
  });

  test("joins the fields of every variant, less those that repeat a flattened one", () => {
    const solids = { "x-label": "Solids" };
    const dry = { "x-label": "By dry weight", properties: { solids } };
    expect(
      typesOf({
        Spec: {
          properties: { fat: { "x-label": "Fat" }, Dry: true, Wet: true },
          oneOf: [{ properties: { Dry: dry } }, { properties: { Wet: { "x-label": "Wet" } } }],
        },
      }).Spec.fields,
    ).toEqual({
      fat: { label: "Fat" },
      Dry: { label: "By dry weight", fields: { solids: { label: "Solids" } } },
      Wet: { label: "Wet" },
    });
  });

  test("lists the names that a type can be, with their labels", () => {
    expect(typesOf({ Part: { oneOf: [{ const: "WholeEgg", "x-label": "Whole egg" }] } })).toEqual({
      Part: { values: { WholeEgg: "Whole egg" } },
    });
  });

  test("cuts a default to what isn't its fields' own", () => {
    const number = (value: number): Schema => ({ "x-label": "Number", default: value });
    const definitions = {
      Inner: { properties: { a: number(0), b: number(1) } },
      Outer: { properties: { inner: { "x-label": "Inner", ...ref("Inner"), default: {} } } },
    };
    /** The default of a field of the type `Outer`, given as `value`. */
    const defaultOf = (value: unknown) =>
      typesOf({
        ...definitions,
        Spec: { properties: { outer: { "x-label": "Outer", ...ref("Outer"), default: value } } },
      }).Spec.fields?.outer.default;

    expect(defaultOf({ inner: { a: 0, b: 1 } })).toEqual({});
    expect(defaultOf({ inner: { a: 0, b: 2 } })).toEqual({ inner: { a: 0, b: 2 } });
  });

  test("leaves out a type that has nothing to show", () => {
    expect(typesOf({ Source: { anyOf: [{}, ref("Spec")] } })).toEqual({});
  });

  test.each<[error: string, schema: Schema]>([
    ["No label for Spec.a", { properties: { a: {} } }],
    ["A value without a label in Spec", { enum: ["Milk"] }],
    ['Unknown unit or basis "oz" in Spec', { "x-unit": "oz" }],
    [
      'Unknown unit or basis "cup" in Spec.a',
      { properties: { a: { "x-label": "A", "x-basis": "cup" } } },
    ],
    [
      "More than one type for Spec.a: B, C",
      { properties: { a: { "x-label": "A", anyOf: [ref("B"), ref("C")] } } },
    ],
    [
      "Variants of Spec differ on a",
      { oneOf: ["A", "B"].map((label) => ({ properties: { a: { "x-label": label } } })) },
    ],
  ])("throws: %s", (error, schema) => {
    expect(() => typesOf({ Spec: schema })).toThrow(error);
  });
});
