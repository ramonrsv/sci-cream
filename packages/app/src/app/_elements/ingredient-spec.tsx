"use client";

import { type ReactNode } from "react";
import { JsonView } from "react-json-view-lite";

import { type SpecEntryJson } from "@workspace/sci-cream";
import {
  type SpecBasis,
  type SpecField,
  type SpecUnit,
  specTypes,
} from "@workspace/sci-cream/spec-fields";

import { PanelHeader } from "@/app/_elements/panel-header";
import { SegmentedToggle } from "@/app/_elements/selects/segmented-toggle";
import { usePersistedState } from "@/lib/hooks/use-persisted-state";
import { specKindOf } from "@/lib/sci-cream/spec-docs";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import { JSON_VIEW_PROPS } from "@/lib/styles/json-view";

/** How a spec is shown: as a list of its fields by name, or as the JSON the calculator reads */
export enum SpecShownAs {
  List = "list",
  Json = "json",
}

/** The toggle's buttons, in order */
const SHOWN_AS_LABELS: Record<SpecShownAs, string> = {
  [SpecShownAs.List]: "Spec",
  [SpecShownAs.Json]: "JSON",
};

/** Whether `value`, read back from storage, is one of {@link SpecShownAs} */
function isShownAs(value: unknown): value is SpecShownAs {
  return (Object.values(SpecShownAs) as unknown[]).includes(value);
}

/** An object of a spec's JSON, by field */
type JsonObject = Record<string, unknown>;

/** Whether `value` is a {@link JsonObject}, and not a list */
function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** What the numbers in a spec, or a part of one, are in, handed down until a field gives its own */
interface Numbers {
  unit?: SpecUnit | null;
  basis?: SpecBasis | null;
}

/** `outer`, but for the unit and basis that `own` gives; a `null` in it is one given */
function innerNumbers(outer: Numbers, own: Numbers | undefined): Numbers {
  return {
    unit: own?.unit === undefined ? outer.unit : own.unit,
    basis: own?.basis === undefined ? outer.basis : own.basis,
  };
}

/** Types of a field given in one of several ways, e.g. a weight or a volume: they take one row */
const ONE_OF_TYPES: readonly string[] = ["Unit", "AddedSalt", "DeclaredSolids"];

/**
 * Fields that are part of another, e.g. a label's saturated fat, which is in its total fat. They
 * sit a step in under it, as on a nutrition label, where the spec has it.
 */
const PART_OF: Readonly<Record<string, readonly string[]>> = {
  saturated_fat: ["fat", "total_fat"],
  trans_fat: ["fat", "total_fat"],
  casein: ["protein"],
  fiber: ["carbohydrate", "carbohydrates"],
  sugars: ["carbohydrate", "carbohydrates"],
};

/**
 * What `numbers` are relative to, in words, or `undefined` where there's nothing to say: a relative
 * scale, a serving size, or alcohol by volume, whose name says it.
 */
function basisText({ unit, basis }: Numbers, serving: string): string | undefined {
  if (unit === null) return undefined;
  if (basis === "whole") return unit === "%" ? "of total weight" : "per 100 g";
  if (basis === "serving") return serving;
  return undefined;
}

/** "per serving of 250 ml", or without the size if the spec gives none that reads as an amount */
function servingText(spec: JsonObject): string {
  const size = isJsonObject(spec.serving_size) ? Object.entries(spec.serving_size)[0] : undefined;
  const unit = size && specTypes.Unit?.fields?.[size[0]]?.unit;
  return size && unit ? `per serving of ${String(size[1])} ${unit}` : "per serving";
}

/** A row's value: a number, or a word in the text's own face, then the unit in a narrow column */
function Value({ value, field, unit }: { value: unknown; field?: SpecField; unit?: ReactNode }) {
  const isNumber = typeof value === "number";
  let text: string;
  if (typeof value === "boolean") text = value ? "Yes" : "No";
  else if (typeof value === "string") {
    text = (field?.type && specTypes[field.type]?.values?.[value]) || value;
  } else text = isNumber ? String(value) : JSON.stringify(value);

  return (
    <dd className="flex min-w-0 items-baseline gap-1">
      <span className={`text-right wrap-anywhere ${isNumber ? "font-mono" : ""}`}>{text}</span>{" "}
      <span className="text-txt-sec w-8 shrink-0 text-xs">{isNumber && unit}</span>
    </dd>
  );
}

/** What every row of one spec's list shares: what its numbers are of, unless the row says other */
interface ListContext {
  /** The header's caption, which a row's own basis is noted only when it differs from */
  caption: string | undefined;
  /** The spec's serving, in words */
  serving: string;
}

/** One field, by name: its value and unit on a row, or its own fields in a list a step in */
function FieldRow({
  field,
  name,
  value,
  outer,
  context,
  indented,
}: {
  /** How to show it; `undefined` for one that the app doesn't know, shown as the JSON has it */
  field: SpecField | undefined;
  name: string;
  value: unknown;
  outer: Numbers;
  context: ListContext;
  indented: boolean;
}) {
  const label = field?.label ?? name;
  const type = field?.type === undefined ? undefined : specTypes[field.type];
  const fields = field?.fields ?? type?.fields;
  const numbers = innerNumbers(innerNumbers(outer, type), field);

  if (isJsonObject(value) && fields) {
    const set = Object.entries(value);
    if (set.length === 0) {
      return (
        <Row label={label} indented={indented} notes={[]}>
          <Value value="None" />
        </Row>
      );
    }
    const only = set.length === 1 ? fields[set[0][0]] : undefined;
    if (only === undefined || !ONE_OF_TYPES.includes(field?.type ?? "")) {
      return (
        <div className={indented ? "pl-4" : undefined}>
          <dt className="px-3 py-0.75">{label}</dt>
          <dd className="pl-4">
            <FieldList value={value} fields={fields} outer={numbers} context={context} />
          </dd>
        </div>
      );
    }
    const inner = innerNumbers(numbers, only);
    // A unit's own names, e.g. weight, are said by the unit; others say which way it's given
    const way = field?.type === "Unit" ? undefined : only.label.toLowerCase();
    return (
      <Row label={label} indented={indented} notes={[way, noteOf(inner, context)]}>
        <Value value={set[0][1]} field={only} unit={inner.unit} />
      </Row>
    );
  }

  const note = field && typeof value === "number" ? noteOf(numbers, context) : undefined;
  return (
    <Row label={label} indented={indented} notes={[note]}>
      <Value value={value} field={field} unit={field && numbers.unit} />
    </Row>
  );
}

/** What `numbers` are of, where that isn't what the header's caption says */
function noteOf(numbers: Numbers, { caption, serving }: ListContext): string | undefined {
  const text = basisText(numbers, serving);
  return text === caption ? undefined : text;
}

/** A row: a name, any quiet notes after it, and its value at the right end */
function Row({
  label,
  notes,
  indented,
  children,
}: {
  label: string;
  notes: (string | undefined)[];
  indented: boolean;
  children: ReactNode;
}) {
  const note = notes.filter((text) => text !== undefined).join(", ");
  return (
    <div
      className={`hover:bg-hov flex items-baseline justify-between gap-3 py-0.75 pr-3 ${
        indented ? "pl-7" : "pl-3"
      }`}
    >
      <dt>
        {label}
        {note && <span className="text-txt-sec text-xs"> {note}</span>}
      </dt>
      {children}
    </div>
  );
}

/**
 * The fields that `value` gives, in the order of `fields`, then any that aren't in it. One it gives
 * as `null` is left out, as if it weren't given.
 */
function FieldList({
  value,
  fields,
  outer,
  context,
}: {
  value: JsonObject;
  fields: Record<string, SpecField>;
  outer: Numbers;
  context: ListContext;
}) {
  const given = Object.keys(value).filter((name) => value[name] !== null);
  const names = [
    ...Object.keys(fields).filter((name) => given.includes(name)),
    ...given.filter((name) => !Object.hasOwn(fields, name)),
  ];
  return (
    <dl>
      {names.map((name) => (
        <FieldRow
          key={name}
          name={name}
          field={Object.hasOwn(fields, name) ? fields[name] : undefined}
          value={value[name]}
          outer={outer}
          context={context}
          indented={PART_OF[name]?.some((whole) => given.includes(whole)) ?? false}
        />
      ))}
    </dl>
  );
}

/**
 * The entry's spec, with how to show it, if it can be a list: one of a type whose numbers are all
 * of the whole ingredient, or of a serving, but where a field says otherwise.
 *
 * @todo The rest show only their JSON: a sweetener, whose numbers can be of its dry solids, a
 *   blend of other ingredients, salt, which is only a name, and an alias.
 */
function listedSpec(entry: SpecEntryJson) {
  const kind = specKindOf(entry);
  const type = kind === undefined ? undefined : specTypes[kind];
  if (kind === undefined || type?.fields === undefined) return undefined;
  if (type.basis !== "whole" && type.basis !== "serving") return undefined;

  const spec = (entry as JsonObject)[kind];
  return isJsonObject(spec) ? { spec, type, fields: type.fields } : undefined;
}

/**
 * Strip an entry down to what its JSON shows: the EntitySearch `_source` tag is internal, and the
 * `comments` field renders separately under the spec via `Markdown`.
 */
function displayEntry(entry: SpecEntryJson): object {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { _source, comments, ...display } = entry as SpecEntryJson & {
    _source?: unknown;
    comments?: unknown;
  };
  return display;
}

/**
 * An ingredient's spec: a list of the fields it gives, by name and with their units, or its JSON,
 * picked by a toggle at the right end of the header. The choice holds for every ingredient, and is
 * remembered. A spec that has no list yet shows its JSON alone; see {@link listedSpec}.
 */
export function IngredientSpec({ entry }: { entry: SpecEntryJson }) {
  const [shownAs, setShownAs] = usePersistedState<SpecShownAs>(
    STORAGE_KEYS.ingredientSpecShownAs,
    SpecShownAs.List,
    { isValid: isShownAs },
  );

  const json = <JsonView data={displayEntry(entry)} {...JSON_VIEW_PROPS} />;
  const listed = listedSpec(entry);
  if (listed === undefined) return <div data-testid="ingredient-spec">{json}</div>;

  const { spec, type, fields } = listed;
  const serving = servingText(spec);
  const caption = basisText(type, serving);
  const showsList = shownAs === SpecShownAs.List;

  return (
    <div className="data-card" data-testid="ingredient-spec">
      <PanelHeader
        title="Spec"
        caption={showsList && type.unit === "%" ? `% ${caption}` : showsList ? caption : undefined}
        trailing={
          <SegmentedToggle
            ariaLabel="Show spec as"
            size="xs"
            value={shownAs}
            onChange={setShownAs}
            options={Object.values(SpecShownAs).map((option) => ({
              value: option,
              label: SHOWN_AS_LABELS[option],
              testId: `spec-shown-as-${option}`,
            }))}
            testId="spec-shown-as"
          />
        }
      />
      {showsList ? (
        <div className="pt-0.5 pb-2 text-sm" data-testid="spec-list">
          {Object.keys(spec).length === 0 ? (
            <p className="text-txt-sec px-3 py-0.75">No fields given, so each has its default.</p>
          ) : (
            <FieldList value={spec} fields={fields} outer={type} context={{ caption, serving }} />
          )}
        </div>
      ) : (
        json
      )}
    </div>
  );
}
