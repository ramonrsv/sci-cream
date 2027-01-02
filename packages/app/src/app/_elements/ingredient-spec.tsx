"use client";

import { type ReactNode } from "react";
import { JsonView } from "react-json-view-lite";

import {
  type Category,
  type Ingredient,
  type IngredientSpecJson,
  type SpecEntryJson,
  allSpecEntries,
  isSpecEntryAlias,
} from "@workspace/sci-cream";
import {
  type SpecBasis,
  type SpecField,
  type SpecType,
  type SpecUnit,
  specTypes,
} from "@workspace/sci-cream/spec-fields";

import { EntryLink } from "@/app/_elements/entry-link";
import { PanelHeader } from "@/app/_elements/panel-header";
import { SegmentedToggle } from "@/app/_elements/selects/segmented-toggle";
import { ShareLine, formatSharePercent } from "@/app/_elements/share-bar";
import { builtInIngredientPath } from "@/lib/entry-paths";
import { usePersistedState } from "@/lib/hooks/use-persisted-state";
import { specKindOf } from "@/lib/sci-cream/spec-docs";
import { filledInFields } from "@/lib/sci-cream/spec-filled-in";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import { getCssColor, ingredientColor } from "@/lib/styles/colors";
import { JSON_VIEW_PROPS } from "@/lib/styles/json-view";

/** How a spec is shown: as a list of its fields by name, or as the JSON the calculator reads */
export enum SpecShownAs {
  List = "list",
  Json = "json",
}

/** The toggle's buttons, in order */
const SHOWN_AS_LABELS: Record<SpecShownAs, string> = {
  [SpecShownAs.List]: "List",
  [SpecShownAs.Json]: "JSON",
};

/**
 * "Specification", cut to "Spec" where it doesn't fit. `fullFrom` is the class that shows all of it
 * from a width of the container, such as `@[325px]:inline`. It is one element, as the gap of a flex
 * parent would otherwise split the word.
 */
export function SpecTitle({ fullFrom }: { fullFrom: string }) {
  return (
    <span>
      Spec<span className={`hidden ${fullFrom}`}>ification</span>
    </span>
  );
}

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

/** Types of a field that is of the whole ingredient or of its dry solids, as its way to give it */
const SCALING_TYPES: readonly string[] = ["Scaling_of_double", "Scaling_of_Unit"];

/** Types of a field given in one of several ways, e.g. a weight or a volume: they take one row */
const ONE_OF_TYPES: readonly string[] = ["Unit", "AddedSalt", "DeclaredSolids", ...SCALING_TYPES];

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
  if (basis === "solids") return unit === "%" ? "of dry weight" : "per 100 g of dry solids";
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
    <dd className={`flex items-baseline gap-1 ${isNumber ? "shrink-0" : "min-w-0"}`}>
      <span className={`text-right ${isNumber ? "font-mono" : "wrap-anywhere"}`}>{text}</span>{" "}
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
  /** Whether a group's fields follow on from those around it, with no name for the group */
  flat?: boolean;
}

/** A field's value, past the one way it's given in, e.g. as a weight, if it's of such a type */
interface GivenValue {
  value: unknown;
  field: SpecField | undefined;
  numbers: Numbers;
  /** Which way it's given, in words, unless its unit says it */
  notes: (string | undefined)[];
}

/** `given`, past the way it's given in, and any inside that, e.g. of the solids, as a molar mass */
function pastOneOf(given: GivenValue): GivenValue {
  const { value, field, numbers, notes } = given;
  if (!ONE_OF_TYPES.includes(field?.type ?? "") || !isJsonObject(value)) return given;
  const ways = Object.entries(value);
  const way = ways.length === 1 ? specTypes[field!.type!]?.fields?.[ways[0][0]] : undefined;
  if (way === undefined) return given;

  let note: string | undefined = way.label.toLowerCase();
  // A unit says that it's a weight, but not that the value is worked out from a molar mass
  if (field!.type === "Unit") note = way.unit === "g/mol" ? `as ${note}` : undefined;
  const inner = innerNumbers(numbers, way);
  // Of a scaled value, the way says what it's of
  if (SCALING_TYPES.includes(field!.type!)) inner.basis = null;
  return pastOneOf({ value: ways[0][1], field: way, numbers: inner, notes: [...notes, note] });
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
  const numbers = innerNumbers(innerNumbers(outer, type), field);
  const given = pastOneOf({ value, field, numbers, notes: [] });
  const fields = field?.fields ?? type?.fields;

  if (given.field === field && isJsonObject(value) && fields) {
    if (Object.keys(value).length === 0) {
      return (
        <Row label={label} indented={indented} notes={[]}>
          <Value value="None" />
        </Row>
      );
    }
    if (context.flat) {
      return <FieldRows value={value} fields={fields} outer={numbers} context={context} />;
    }
    return (
      <div className={indented ? "pl-4" : undefined}>
        <dt className="px-3 py-0.75">{label}</dt>
        <dd className="pl-4">
          <FieldList value={value} fields={fields} outer={numbers} context={context} />
        </dd>
      </div>
    );
  }

  const ofWhat =
    field && typeof given.value === "number"
      ? basisText(given.numbers, context.serving)
      : undefined;
  const notes = [...given.notes, ofWhat].filter((note) => note !== context.caption);
  return (
    <Row label={label} indented={indented} notes={notes}>
      <Value value={given.value} field={given.field} unit={field && given.numbers.unit} />
    </Row>
  );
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

/** Props for {@link FieldRows} and {@link FieldList} */
interface FieldListProps {
  value: JsonObject;
  fields: Record<string, SpecField>;
  outer: Numbers;
  context: ListContext;
}

/**
 * The fields that `value` gives, in the order of `fields`, then any that aren't in it. One it gives
 * as `null` is left out, as if it weren't given.
 */
function FieldRows({ value, fields, outer, context }: FieldListProps) {
  const given = Object.keys(value).filter((name) => value[name] !== null);
  const names = [
    ...Object.keys(fields).filter((name) => given.includes(name)),
    ...given.filter((name) => !Object.hasOwn(fields, name)),
  ];
  return (
    <>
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
    </>
  );
}

/** A list of {@link FieldRows} */
function FieldList(props: FieldListProps) {
  return (
    <dl>
      <FieldRows {...props} />
    </dl>
  );
}

/** A part of a spec whose numbers are of something else than the rest, under a line saying what */
function Section({
  title,
  caption,
  children,
}: {
  title: string;
  caption: string | undefined;
  children: ReactNode;
}) {
  return (
    <section className="not-first:border-brd not-first:mt-1.5 not-first:border-t not-first:pt-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 px-3 py-0.75">
        <h3 className="text-xs font-semibold">{title}</h3>
        <span className="text-txt-sec text-xs">{caption}</span>
      </div>
      {children}
    </section>
  );
}

/** What a sweetener has if given by dry weight: how much of it is solids. The rest have water */
const DRY_WEIGHT_FIELD = "ByDryWeight";

/** Fields of a sweetener on a scale of their own, each of the whole ingredient or of its solids */
const SCALED_FIELDS = ["pod", "pac"];

/**
 * A sweetener: what it's made of, sugars, polyols and the rest in one run, then its strengths, if
 * given. One given by dry weight starts with how much of it is solids, apart from what they hold.
 */
function SweetenerList({ spec, type, fields }: { spec: JsonObject } & ListedType) {
  const pick = (names: string[]) =>
    Object.fromEntries(Object.entries(spec).filter(([name]) => names.includes(name)));

  const isDry = DRY_WEIGHT_FIELD in spec;
  const scaled = pick(SCALED_FIELDS);
  const whole = pick(isDry ? [DRY_WEIGHT_FIELD] : []);
  const apart = [...Object.keys(scaled), ...Object.keys(whole)];
  const made = pick(Object.keys(spec).filter((name) => !apart.includes(name)));

  const numbers: Numbers = { unit: type.unit, basis: isDry ? "solids" : "whole" };
  const list = (value: JsonObject, caption: string | undefined) => (
    <FieldList
      value={value}
      fields={fields}
      outer={numbers}
      context={{ caption, serving: "", flat: true }}
    />
  );
  // What the first of the strengths is of, which a row's note says only for one that differs
  const [first] = SCALED_FIELDS.filter((name) => name in scaled).map(
    (name) => pastOneOf({ value: scaled[name], field: fields[name], numbers, notes: [] }).notes[0],
  );

  return (
    <>
      {isDry ? (
        <>
          <Section title="The whole ingredient" caption="% of total weight">
            {list(whole, "of total weight")}
          </Section>
          <Section title="Its dry solids" caption="% of dry weight">
            {list(made, "of dry weight")}
          </Section>
        </>
      ) : (
        <div>{list(made, "of total weight")}</div>
      )}
      {Object.keys(scaled).length > 0 && (
        <Section title="Sweetness and freezing" caption={first}>
          {list(scaled, first)}
        </Section>
      )}
    </>
  );
}

/** What a blend's rows need to know of the ingredients it can name */
interface BlendContext {
  /** The blend's category, for the color of a component whose own isn't known */
  category: Category | undefined;
  /** The user's own specs that it can name, each in place of any built-in of the same name */
  userSpecs: readonly IngredientSpecJson[];
}

/** One of the ingredients in a blend: its name or its own spec, and how much of it there is */
interface BlendComponent {
  source: string | { kind: string; listed: ListedSpec };
  weight: number;
}

/** A component as a blend's spec gives it, or `undefined` if it isn't one the app can list */
function blendComponent(given: unknown, context: BlendContext): BlendComponent | undefined {
  if (!Array.isArray(given) || typeof given[1] !== "number") return undefined;
  const [source, weight] = given as [unknown, number];
  if (typeof source === "string") return { source, weight };

  const [kind, spec] = isJsonObject(source) ? (Object.entries(source)[0] ?? []) : [];
  const listed = kind === undefined ? undefined : listSpec(kind, spec, context);
  return kind === undefined || listed === undefined
    ? undefined
    : { source: { kind, listed }, weight };
}

/**
 * One ingredient of a blend: its name, linked to its page if it's a built-in, and how much of the
 * blend it is, with a line under it for its share. One given by its own spec has that under it.
 */
function BlendRow({
  component: { source, weight },
  share,
  byParts,
  context: { category, userSpecs },
}: {
  component: BlendComponent;
  /** Its fraction of the blend */
  share: number;
  byParts: boolean;
  context: BlendContext;
}) {
  const isNamed = typeof source === "string";
  const own = isNamed ? userSpecs.find(({ name }) => name === source) : undefined;
  const builtIn = isNamed && own === undefined ? aliasTarget(source) : undefined;
  const color = (own ?? builtIn)?.category ?? category;
  const caption = isNamed ? undefined : source.listed.caption;

  return (
    <>
      <div className="hover:bg-hov relative flex items-baseline justify-between gap-3 px-3 pt-1 pb-2">
        <dt className="min-w-0 flex-1">
          {!isNamed && specKindLabel(source.kind)}
          {!isNamed && (
            <span className="text-txt-sec text-xs">
              {" "}
              {["its own spec", caption].filter(Boolean).join(", ")}
            </span>
          )}
          {isNamed &&
            (builtIn ? (
              <EntryLink href={builtInIngredientPath(source)}>{source}</EntryLink>
            ) : (
              source
            ))}
          {color && <ShareLine fraction={share} color={getCssColor(ingredientColor(color))} />}
        </dt>
        <Value value={weight} unit={byParts ? (weight === 1 ? "part" : "parts") : "%"} />
        {byParts && (
          <dd className="text-txt-sec w-10 shrink-0 text-right font-mono text-xs">
            {formatSharePercent(share * 100)}%
          </dd>
        )}
      </div>
      {!isNamed && <dd className="pb-1 pl-4">{source.listed.list}</dd>}
    </>
  );
}

/** How to list a blend: a row for each ingredient in it, in the order given */
function listBlend(spec: JsonObject, context: BlendContext): ListedSpec | undefined {
  const byParts = "ByParts" in spec;
  const given = byParts ? spec.ByParts : spec.ByPercentage;
  if (!Array.isArray(given)) return undefined;
  const components = given.map((component) => blendComponent(component, context));
  if (!components.every((component) => component !== undefined)) return undefined;

  const total = components.reduce((sum, { weight }) => sum + weight, 0);
  const whole = byParts ? total : 100;
  return {
    caption: byParts ? `in parts, ${Number(total.toFixed(2))} in all` : "% of total weight",
    list: (
      <dl>
        {components.map((component, i) => (
          <BlendRow
            key={i}
            component={component}
            share={whole > 0 ? component.weight / whole : 0}
            byParts={byParts}
            context={context}
          />
        ))}
      </dl>
    ),
  };
}

/** What a kind of spec is called, e.g. "Nut" for a `NutSpec` */
function specKindLabel(kind: string): string {
  return specTypes.TaggedSpec?.fields?.[kind]?.label ?? kind;
}

/** A spec type and its fields, for one that has any */
interface ListedType {
  type: SpecType;
  fields: Record<string, SpecField>;
}

/** How a spec is listed: its rows, and what its numbers are of, for the header */
interface ListedSpec {
  caption?: string;
  list: ReactNode;
}

/**
 * How to list `spec`, of the type `kind`, or `undefined` if it can only be shown as JSON: one of a
 * type that the app doesn't know, or that isn't as its type has it.
 */
function listSpec(kind: string, spec: unknown, blend: BlendContext): ListedSpec | undefined {
  const type = specTypes[kind];
  if (type === undefined) return undefined;

  if (typeof spec === "string") {
    // One that is only a name, such as salt
    const field = { label: specKindLabel(kind), type: kind };
    const context = { caption: undefined, serving: "" };
    return {
      list: (
        <FieldList
          value={{ [kind]: spec }}
          fields={{ [kind]: field }}
          outer={{}}
          context={context}
        />
      ),
    };
  }
  if (!isJsonObject(spec) || type.fields === undefined) return undefined;
  const { fields } = type;

  if (kind === "CompositeSpec") return listBlend(spec, blend);
  if (kind === "SweetenerSpec") {
    return {
      caption: DRY_WEIGHT_FIELD in spec ? undefined : "% of total weight",
      list: <SweetenerList spec={spec} type={type} fields={fields} />,
    };
  }

  const serving = servingText(spec);
  const caption = basisText(type, serving);
  return {
    caption: caption && type.unit === "%" ? `% ${caption}` : caption,
    list:
      Object.keys(spec).length === 0 ? (
        <p className="text-txt-sec px-3 py-0.75">No fields given, so each has its default.</p>
      ) : (
        <FieldList value={spec} fields={fields} outer={type} context={{ caption, serving }} />
      ),
  };
}

/** The built-in ingredient that an alias is another name `for`, or `undefined` if not found */
export function aliasTarget(target: string): IngredientSpecJson | undefined {
  return allSpecEntries.find(
    (entry): entry is IngredientSpecJson => !isSpecEntryAlias(entry) && entry.name === target,
  );
}

/** How to list the entry's spec: its own, or for an alias, that of the ingredient it names */
function listEntry(
  entry: SpecEntryJson,
  userSpecs: readonly IngredientSpecJson[],
): ListedSpec | undefined {
  if (!isSpecEntryAlias(entry)) {
    const kind = specKindOf(entry);
    if (kind === undefined) return undefined;
    const { category } = entry;
    return listSpec(kind, (entry as unknown as JsonObject)[kind], { category, userSpecs });
  }

  const target = aliasTarget(entry.for);
  const listed = target && listEntry(target, userSpecs);
  if (listed === undefined) return undefined;
  return {
    caption: listed.caption,
    list: (
      <>
        <p className="px-3 py-0.75">
          Another name for{" "}
          <EntryLink href={builtInIngredientPath(entry.for)}>{entry.for}</EntryLink>, whose spec is:
        </p>
        <div>{listed.list}</div>
      </>
    ),
  };
}

/**
 * The fields that the entry's spec leaves out, with the values that the app worked out for them, in
 * gray under those it gives. Renders nothing where there are none; see {@link filledInFields}.
 */
function FilledIn({ entry, ingredient }: { entry: SpecEntryJson; ingredient: Ingredient }) {
  const shown = isSpecEntryAlias(entry) ? aliasTarget(entry.for) : entry;
  const kind = shown && specKindOf(shown);
  const spec = kind === undefined ? undefined : (shown as unknown as JsonObject)[kind];
  const type = kind === undefined ? undefined : specTypes[kind];
  if (kind === undefined || !isJsonObject(spec) || type?.fields === undefined) return null;

  const filled = filledInFields(kind, spec, ingredient);
  if (Object.keys(filled).length === 0) return null;
  const serving = servingText(spec);
  // A row says what its number is of only where that isn't what the header says
  const context = { caption: basisText(type, serving), serving };
  return (
    <Section title="Filled in" caption="worked out by the app">
      <div className="text-txt-sec" data-testid="spec-filled-in">
        <FieldList value={filled} fields={type.fields} outer={type} context={context} />
      </div>
    </Section>
  );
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
 * An ingredient's spec: a list of the fields it gives, by name and with their units, then of those
 * that the app filled in, or its JSON, picked by a toggle at the right end of the header. The choice
 * holds for every ingredient, and is remembered. A spec that has no list shows its JSON alone; see
 * {@link listSpec}.
 */
export function IngredientSpec({
  entry,
  ingredient,
  userSpecs = [],
}: {
  entry: SpecEntryJson;
  /** The ingredient made from it, if any, for the values of the fields that it leaves out */
  ingredient?: Ingredient;
  /** The user's own specs that a blend can name; none for a built-in, made only of built-ins */
  userSpecs?: readonly IngredientSpecJson[];
}) {
  const [shownAs, setShownAs] = usePersistedState<SpecShownAs>(
    STORAGE_KEYS.ingredientSpecShownAs,
    SpecShownAs.List,
    { isValid: isShownAs },
  );

  const json = <JsonView data={displayEntry(entry)} {...JSON_VIEW_PROPS} />;
  const listed = listEntry(entry, userSpecs);
  if (listed === undefined) return <div data-testid="ingredient-spec">{json}</div>;

  const showsList = shownAs === SpecShownAs.List;

  return (
    <div className="data-card @container" data-testid="ingredient-spec">
      <PanelHeader
        // The width that a built-in's longest caption needs, "per serving of 250 ml". It is the
        // same for every ingredient, so that the title doesn't change from one to the next.
        title={<SpecTitle fullFrom="@[325px]:inline" />}
        caption={showsList ? listed.caption : undefined}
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
        <div className="@container pt-0.5 pb-2 text-sm" data-testid="spec-list">
          {listed.list}
          {ingredient && <FilledIn entry={entry} ingredient={ingredient} />}
        </div>
      ) : (
        json
      )}
    </div>
  );
}
