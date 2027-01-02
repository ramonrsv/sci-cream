"use client";

import { useCallback } from "react";

import {
  Category,
  allSpecEntries,
  IngredientSpecJson,
  SpecEntryJson,
  isSpecEntryAlias,
  specEntryIntro,
  specEntryName,
} from "@workspace/sci-cream";

import { EntitySearch, EntitySource, Tagged } from "@/app/_components/entity-search";
import { CategoryFilter } from "@/app/_elements/category-filter";
import { DetailPanelHeader, OpenPageAction } from "@/app/_components/detail-panel";
import { AddToRecipeAction } from "@/app/_elements/add-to-recipe";
import { ShareIngredientAction } from "@/app/_elements/ingredient-share-dialog";
import {
  IngredientDetailBody,
  IngredientMetaTags,
  ingredientCategory,
  ingredientComments,
} from "@/app/_elements/ingredient-detail-body";
import { builtInIngredientPath } from "@/lib/entry-paths";
import { STORAGE_KEYS, leafKey } from "@/lib/storage-keys";
import { useRetainedState } from "@/lib/hooks/use-retained-state";
import { CategoryTag } from "@/app/_elements/category-dot";
import { FileIntro } from "@/app/_elements/file-intro";
import { Markdown } from "@/app/_elements/markdown";

/** Props for {@link IngredientSearch} */
export interface IngredientSearchProps {
  /** User-saved ingredient specs from an external source such as a database */
  savedSpecs?: IngredientSpecJson[];
  /** Whether `savedSpecs` are yet to load, so that an empty list says so */
  savedSpecsPending?: boolean;
}

/** Case-insensitive match against name and, for aliases, the target name; otherwise category */
export function ingredientMatchesQuery(entry: SpecEntryJson, q: string): boolean {
  if (specEntryName(entry).toLowerCase().includes(q)) return true;
  if (isSpecEntryAlias(entry)) return entry.for.toLowerCase().includes(q);
  return entry.category.toLowerCase().includes(q);
}

/** How many of `entries` each category holds, an alias counted under its target's category */
export function countByCategory(entries: SpecEntryJson[]): Partial<Record<Category, number>> {
  const counts: Partial<Record<Category, number>> = {};
  for (const entry of entries) {
    const category = ingredientCategory(entry);
    if (category !== undefined) counts[category] = (counts[category] ?? 0) + 1;
  }
  return counts;
}

/**
 * Full detail panel for an ingredient: header (category/alias meta), body, file intro, comments.
 * On a phone, the open tab stays from one ingredient to the next, so they can be compared.
 */
function IngredientDetailPanel({
  entry,
  savedSpecs,
}: {
  entry: Tagged<SpecEntryJson>;
  savedSpecs: IngredientSpecJson[];
}) {
  const comments = ingredientComments(entry);
  const intro = entry._source === EntitySource.Embedded ? specEntryIntro(entry) : undefined;
  const hasNotes = !!intro || !!comments;

  return (
    <>
      <DetailPanelHeader
        title={specEntryName(entry)}
        source={entry._source}
        meta={<IngredientMetaTags entry={entry} />}
      >
        <AddToRecipeAction name={specEntryName(entry)} />
        {entry._source === EntitySource.Embedded && (
          <>
            <OpenPageAction
              href={builtInIngredientPath(specEntryName(entry))}
              label="Open ingredient page"
            />
            <ShareIngredientAction name={specEntryName(entry)} />
          </>
        )}
      </DetailPanelHeader>
      <IngredientDetailBody
        entry={entry}
        userSpecs={entry._source === EntitySource.Saved ? savedSpecs : undefined}
        persistKey={STORAGE_KEYS.ingredientSearchCompositionView}
        comments={
          hasNotes && (
            <>
              {/* Keyed by entry, so one left open won't push the next entry's comments down */}
              {intro && <FileIntro key={specEntryName(entry)} intro={intro} />}
              {comments && <Markdown text={comments} />}
            </>
          )
        }
        tabRetainKey={leafKey(STORAGE_KEYS.ingredientSearch, "tab")}
      />
    </>
  );
}

/**
 * Searchable list of ingredients from the embedded sci-cream dataset and an optional collection
 * of user-saved specs. Built-in entries include aliases; saved entries are independent specs only.
 * Clicking an entry opens its spec alongside its resolved composition in a side panel.
 */
export function IngredientSearch({ savedSpecs = [], savedSpecsPending }: IngredientSearchProps) {
  const [categories, setCategories] = useRetainedState<Category[]>(
    leafKey(STORAGE_KEYS.ingredientSearch, "categories"),
    [],
  );

  const matchesFilters = useCallback(
    (entry: Tagged<SpecEntryJson>) => {
      if (categories.length === 0) return true;
      const category = ingredientCategory(entry);
      return category !== undefined && categories.includes(category);
    },
    [categories],
  );

  const renderFilterRow = (matching: Tagged<SpecEntryJson>[]) => (
    <CategoryFilter
      counts={countByCategory(matching)}
      selected={categories}
      onChange={setCategories}
    />
  );

  /**
   * Subtitle line under each list-item title: the entry's category for specs, the resolved
   * target's category plus an "Alias" badge for aliases. Truncates the category text on overflow
   * while keeping the badge visible.
   */
  const renderListItemSubtitle = (entry: Tagged<SpecEntryJson>) => {
    const category = ingredientCategory(entry);
    return (
      <span className="text-secondary flex min-w-0 items-center gap-1 text-xs">
        {category && <CategoryTag category={category} className="min-w-0 truncate" />}
        {isSpecEntryAlias(entry) && <span className="meta-tag shrink-0">Alias</span>}
      </span>
    );
  };

  return (
    <EntitySearch<SpecEntryJson>
      id={STORAGE_KEYS.ingredientSearch}
      embeddedEntries={allSpecEntries}
      savedEntries={savedSpecs}
      savedEntriesPending={savedSpecsPending}
      getId={specEntryName}
      matchesQuery={ingredientMatchesQuery}
      matchesFilters={matchesFilters}
      renderFilterRow={renderFilterRow}
      searchPlaceholder="Search by name or category…"
      listLabel="Ingredients"
      emptyDetailText="Select an ingredient to see details"
      emptyResultsText="No ingredients found."
      loadingResultsText="Loading saved ingredients…"
      renderListItemSubtitle={renderListItemSubtitle}
      renderDetailPanel={(entry) => <IngredientDetailPanel entry={entry} savedSpecs={savedSpecs} />}
    />
  );
}
