"use client";

import { useMemo } from "react";
import Link from "next/link";
import { JsonView } from "react-json-view-lite";

import {
  allSpecEntries,
  Category,
  Ingredient,
  SpecEntryJson,
  isSpecEntryAlias,
  specEntryName,
} from "@workspace/sci-cream";

import { CategoryTag } from "@/app/_elements/category-dot";
import { EntryLink } from "@/app/_elements/entry-link";
import { IngredientParts } from "@/app/_elements/ingredient-parts";
import { CompositionView } from "@/app/_elements/tables/composition";
import { ToolbarSpacer } from "@/app/_elements/selects/toolbar-spacer";
import { builtInIngredientPath } from "@/lib/entry-pages";
import { STD_COMPONENT_H_PX } from "@/lib/styles/sizes";
import { useFreeOnReplace, useSeededWasmResources } from "@/lib/resources/wasm";
import { STATE_VAL } from "@/lib/util";
import { JSON_VIEW_PROPS } from "@/lib/styles/json-view";
import { specDocLinks } from "@/lib/sci-cream/spec-docs";

/** Resolve an alias's target category from the embedded data, or `undefined` if not found */
function aliasTargetCategory(target: string): Category | undefined {
  for (const e of allSpecEntries) {
    if (!isSpecEntryAlias(e) && e.name === target) return e.category;
  }
  return undefined;
}

/** The entry's category: a spec's own, an alias's target's, or `undefined` if not found */
export function ingredientCategory(entry: SpecEntryJson): Category | undefined {
  return isSpecEntryAlias(entry) ? aliasTargetCategory(entry.for) : entry.category;
}

/** Extract a non-empty `comments` string from an entry, or `undefined` if absent/empty */
export function ingredientComments(entry: SpecEntryJson): string | undefined {
  const c = (entry as Record<string, unknown>).comments;
  return typeof c === "string" && c.length > 0 ? c : undefined;
}

/**
 * An ingredient's header badges: its category, and for an alias, "Alias" and a link to its target.
 * Aliases are built-in, resolved before the user's specs are seeded, so a target is a built-in too.
 */
export function IngredientMetaTags({ entry }: { entry: SpecEntryJson }) {
  const category = ingredientCategory(entry);
  return (
    <>
      {category && <CategoryTag category={category} />}
      {isSpecEntryAlias(entry) && (
        <>
          <span className="meta-tag">Alias</span>
          <span className="text-secondary text-sm">
            for <EntryLink href={builtInIngredientPath(entry.for)}>{entry.for}</EntryLink>
          </span>
        </>
      )}
    </>
  );
}

/**
 * Strip an entry down to what the spec view shows: the EntitySearch `_source` tag is internal, and
 * the `comments` field renders separately under the spec via `Markdown`.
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
 * Crate documentation for the entry's spec type and the topics it involves; empty if unmapped.
 * The spec type's rustdoc page and the Reference's chapters both open in place.
 */
function SpecDocLinks({ entry }: { entry: SpecEntryJson }) {
  const links = specDocLinks(entry);
  if (links.length === 0) return null;

  return (
    <p className="text-secondary mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm">
      {links.map(({ label, href }) => (
        <Link key={href} href={href} className="standalone-link">
          {label}
        </Link>
      ))}
    </p>
  );
}

/**
 * Shared body of an ingredient detail view: what 100 g of it is made of over its JSON spec, beside
 * the resolved composition. Used by the ingredient-search detail panel and the share viewer.
 */
export function IngredientDetailBody({
  entry,
  persistKey,
}: {
  entry: SpecEntryJson;
  persistKey: string;
}) {
  const wasmResources = useSeededWasmResources()[STATE_VAL];

  // Keyed on `wasmResources` to rerun on reseeds; see `WasmResources`.
  const ingredient = useMemo<Ingredient | undefined>(() => {
    const { wasmBridge } = wasmResources;
    const name = specEntryName(entry);
    return wasmBridge.has_ingredient(name) ? wasmBridge.get_ingredient_by_name(name) : undefined;
  }, [entry, wasmResources]);

  // Free the prior `Ingredient` once a new entry replaces it, never the live one still read by
  // `ingredient.composition` below (see `useFreeOnReplace` for why an effect cleanup is unsafe).
  useFreeOnReplace(ingredient);

  return (
    <div className="@container flex flex-wrap items-start gap-6">
      <div className="min-w-50 flex-1 basis-65">
        {ingredient ? (
          <IngredientParts composition={ingredient.composition} />
        ) : (
          /* Reserve the adjacent view's toolbar height so the JSON spec lines up with it. */
          <div className="hidden @[484px]:block">
            <ToolbarSpacer />
          </div>
        )}
        <JsonView data={displayEntry(entry)} {...JSON_VIEW_PROPS} />
        <SpecDocLinks entry={entry} />
      </div>
      <div
        className="flex max-w-65 min-w-50 flex-1 basis-35 flex-col"
        style={{ maxHeight: `${STD_COMPONENT_H_PX}px` }}
      >
        {ingredient ? (
          // Framed as a panel, as on a recipe page, apart from the spec beside it; it ends at its
          // last row, up to the column's cap, past which the view scrolls.
          <div
            className="data-card flex min-h-0 flex-col *:min-h-0"
            data-testid="ingredient-composition-frame"
          >
            <CompositionView composition={ingredient.composition} persistKey={persistKey} />
          </div>
        ) : (
          <p className="text-secondary text-sm">No composition available.</p>
        )}
      </div>
    </div>
  );
}
