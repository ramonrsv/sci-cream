/**
 * Cuts the JSON schema of the crate's specs down to what it takes to show one, by type and field.
 *
 * It keeps the annotations that `src/specs/schema.rs` documents, of labels, units, bases, and
 * defaults, and which type each field is. It drops what only validates or documents a spec, which
 * is most of the schema. Whatever it can't read, or an unknown unit or basis, is a hard error.
 */
import { isDeepStrictEqual } from "node:util";

import type { SpecBasis, SpecField, SpecType, SpecUnit } from "../../src/ts/spec-fields";

/** A JSON schema, draft 7, with the crate's annotations. */
export interface Schema {
  definitions?: Record<string, Schema>;
  $ref?: string;
  const?: unknown;
  enum?: unknown[];
  default?: unknown;
  /** `true` for one that only repeats a flattened field's, which is in `anyOf` or `oneOf`. */
  properties?: Record<string, Schema | true>;
  allOf?: Schema[];
  anyOf?: Schema[];
  oneOf?: Schema[];
  "x-label"?: string;
  "x-unit"?: string | null;
  "x-basis"?: string | null;
  "x-default"?: string;
}

/** Every unit, as the keys of an object, for the compiler to check that none is missing. */
const UNITS: Record<SpecUnit, true> = {
  "%": true,
  g: true,
  mg: true,
  ml: true,
  kcal: true,
  "g/mol": true,
  parts: true,
};

/** Every basis, likewise. */
const BASES: Record<SpecBasis, true> = {
  whole: true,
  solids: true,
  serving: true,
  volume: true,
  composition_basis: true,
};

/** The types that a schema defines, by name. */
type Definitions = Record<string, Schema>;

/** `value`, a key of `known` or `null`. Throws, naming `where`, if it's neither. */
function knownKey<T extends string>(known: Record<T, true>, value: string | null, where: string) {
  if (value !== null && !Object.hasOwn(known, value))
    throw new Error(`Unknown unit or basis "${value}" in ${where}`);
  return value as T | null;
}

/** The unit and basis that `schema` gives, if any. */
function numbersOf({ "x-unit": unit, "x-basis": basis }: Schema, where: string) {
  return {
    ...(unit !== undefined && { unit: knownKey(UNITS, unit, where) }),
    ...(basis !== undefined && { basis: knownKey(BASES, basis, where) }),
  };
}

/** `schema`, and those that it combines, at any depth. */
function partsOf(schema: Schema): Schema[] {
  const { allOf = [], anyOf = [], oneOf = [] } = schema;
  return [schema, ...[...allOf, ...anyOf, ...oneOf].flatMap(partsOf)];
}

/** The type that `schema` is of, if it's one of those defined. */
function typeNameOf(schema: Schema, where: string): string | undefined {
  const names = partsOf(schema).flatMap(({ $ref }) => $ref?.replace("#/definitions/", "") ?? []);
  if (names.length > 1) throw new Error(`More than one type for ${where}: ${names.join(", ")}`);
  return names[0];
}

/** `value`, of the type called `type`, less the fields that are what leaving them out gives. */
function withoutDefaults(definitions: Definitions, value: unknown, type?: string): unknown {
  if (typeof value !== "object" || value === null || type === undefined) return value;

  const { properties = {} } = definitions[type];
  const given = Object.entries(value).filter(([name, field]) => {
    const property = properties[name];
    if (typeof property !== "object" || !("default" in property)) return true;
    const [own, left] = [field, property.default].map((value) =>
      withoutDefaults(definitions, value, typeNameOf(property, `${type}.${name}`)),
    );
    return !isDeepStrictEqual(own, left);
  });
  return Object.fromEntries(given);
}

/** The field `schema`, at `where`. */
function fieldOf(definitions: Definitions, schema: Schema, where: string): SpecField {
  const label = schema["x-label"];
  if (label === undefined) throw new Error(`No label for ${where}`);

  const type = typeNameOf(schema, where);
  const fields = fieldsOf(definitions, schema, where);
  return {
    label,
    ...numbersOf(schema, where),
    ...("default" in schema && { default: withoutDefaults(definitions, schema.default, type) }),
    ...("x-default" in schema && { defaultText: schema["x-default"] }),
    ...(type !== undefined && { type }),
    ...(fields && { fields }),
  };
}

/** The fields of `schema`, each variant's included, or `undefined` if it has none. */
function fieldsOf(definitions: Definitions, schema: Schema, where: string): SpecType["fields"] {
  const fields: Record<string, SpecField> = {};
  for (const { properties = {} } of partsOf(schema)) {
    for (const [name, property] of Object.entries(properties)) {
      if (property === true) continue;
      const field = fieldOf(definitions, property, `${where}.${name}`);
      if (name in fields && !isDeepStrictEqual(fields[name], field))
        throw new Error(`Variants of ${where} differ on ${name}`);
      fields[name] = field;
    }
  }
  return Object.keys(fields).length > 0 ? fields : undefined;
}

/** The label of each name that `schema` can be, or `undefined` if it isn't one of several names. */
function valuesOf(schema: Schema, where: string): SpecType["values"] {
  const values: Record<string, string> = {};
  for (const { const: value, enum: unlabeled, "x-label": label } of partsOf(schema)) {
    if (value === undefined && unlabeled === undefined) continue;
    if (typeof value !== "string" || label === undefined)
      throw new Error(`A value without a label in ${where}`);
    values[value] = label;
  }
  return Object.keys(values).length > 0 ? values : undefined;
}

/**
 * The types that the schema of a spec defines, by name.
 *
 * One with nothing to show is left out, e.g. a choice of a name or another type.
 */
export function specTypesOf({ definitions = {} }: Schema): Record<string, SpecType> {
  const types: Record<string, SpecType> = {};
  for (const [name, schema] of Object.entries(definitions)) {
    const fields = fieldsOf(definitions, schema, name);
    const values = valuesOf(schema, name);
    const type = {
      ...numbersOf(schema, name),
      ...(fields && { fields }),
      ...(values && { values }),
    };
    if (Object.keys(type).length > 0) types[name] = type;
  }
  return types;
}
