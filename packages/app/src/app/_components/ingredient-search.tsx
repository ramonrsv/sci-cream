"use client";

import {
  allSpecEntries,
  IngredientSpecJson,
  SpecEntryJson,
  isSpecEntryAlias,
  specEntryIntro,
  specEntryName,
} from "@workspace/sci-cream";

import { EntitySearch, EntitySource, Tagged } from "@/app/_components/entity-search";
import { DetailPanelHeader, OpenPageAction } from "@/app/_components/detail-panel";
import { ShareIngredientAction } from "@/app/_elements/ingredient-share-dialog";
import {
  IngredientDetailBody,
  IngredientMetaTags,
  ingredientCategory,
  ingredientComments,
} from "@/app/_elements/ingredient-detail-body";
import { parseBuiltInIngredientLink } from "@/lib/built-in-link";
import { builtInIngredientPath } from "@/lib/entry-pages";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import { FileIntro } from "@/app/_elements/file-intro";
import { Markdown } from "@/app/_elements/markdown";

/** Props for {@link IngredientSearch} */
export interface IngredientSearchProps {
  /** User-saved ingredient specs from an external source such as a database */
  savedSpecs?: IngredientSpecJson[];
}

/** Case-insensitive match against name and, for aliases, the target name; otherwise category */
export function ingredientMatchesQuery(entry: SpecEntryJson, q: string): boolean {
  if (specEntryName(entry).toLowerCase().includes(q)) return true;
  if (isSpecEntryAlias(entry)) return entry.for.toLowerCase().includes(q);
  return entry.category.toLowerCase().includes(q);
}

/** Full detail panel for an ingredient: header (category/alias meta), body, file intro, comments */
function IngredientDetailPanel({ entry }: { entry: Tagged<SpecEntryJson> }) {
  const comments = ingredientComments(entry);
  const intro = entry._source === EntitySource.Embedded ? specEntryIntro(entry) : undefined;

  return (
    <>
      <DetailPanelHeader
        title={specEntryName(entry)}
        source={entry._source}
        meta={<IngredientMetaTags entry={entry} />}
      >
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
        persistKey={STORAGE_KEYS.ingredientSearchCompositionView}
      />
      {/* Keyed by entry, so one left open won't push the next entry's comments down */}
      {intro && <FileIntro key={specEntryName(entry)} intro={intro} />}
      {comments && <Markdown text={comments} />}
    </>
  );
}

/** Reads links to built-in ingredients. */
const INGREDIENT_LINK = { parse: parseBuiltInIngredientLink };

/**
 * Searchable list of ingredients from the embedded sci-cream dataset and an optional collection
 * of user-saved specs. Built-in entries include aliases; saved entries are independent specs only.
 * Clicking an entry opens its raw JSON spec alongside its resolved composition in a side panel.
 */
export function IngredientSearch({ savedSpecs = [] }: IngredientSearchProps) {
  /**
   * Subtitle line under each list-item title: the entry's category for specs, the resolved
   * target's category plus an "Alias" badge for aliases. Truncates the category text on overflow
   * while keeping the badge visible.
   */
  const renderListItemSubtitle = (entry: Tagged<SpecEntryJson>) => {
    const category = ingredientCategory(entry);
    return (
      <span className="text-secondary flex min-w-0 items-center gap-1 text-xs">
        {category && <span className="truncate">{category}</span>}
        {isSpecEntryAlias(entry) && <span className="meta-tag shrink-0">Alias</span>}
      </span>
    );
  };

  return (
    <EntitySearch<SpecEntryJson>
      id={STORAGE_KEYS.ingredientSearch}
      embeddedEntries={allSpecEntries}
      savedEntries={savedSpecs}
      getId={specEntryName}
      matchesQuery={ingredientMatchesQuery}
      searchPlaceholder="Search by name or category…"
      emptyDetailText="Select an ingredient to see details"
      emptyResultsText="No ingredients found."
      link={INGREDIENT_LINK}
      renderListItemSubtitle={renderListItemSubtitle}
      renderDetailPanel={(entry) => <IngredientDetailPanel entry={entry} />}
    />
  );
}
