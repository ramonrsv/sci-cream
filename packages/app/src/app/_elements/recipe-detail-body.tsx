"use client";

import type { ReactNode } from "react";

import { RecipeTable } from "@/app/_elements/tables/recipe";
import { CategoryMix } from "@/app/_elements/category-mix";
import { RecipePropertiesView } from "@/app/_elements/recipe-properties";
import { ToolbarSpacer } from "@/app/_elements/selects/toolbar-spacer";
import { Markdown } from "@/app/_elements/markdown";
import { builtInIngredientHref } from "@/lib/built-in-link";
import { STD_COMPONENT_H_PX } from "@/lib/styles/sizes";
import type { Recipe } from "@/lib/recipe/recipe";

import type { Category, Profile } from "@workspace/sci-cream";

/**
 * Read-only recipe comments rendered as markdown (GFM, with reference footnotes).
 * `linksInNewTab` opens a link to a page of the app in a new tab, as an embed's must.
 */
export function RecipeComments({
  text,
  linksInNewTab = false,
}: {
  text: string;
  linksInNewTab?: boolean;
}) {
  return <Markdown text={text} appLinksInNewTab={linksInNewTab} />;
}

/**
 * Shared body of a recipe detail view: the ingredient table beside the recipe's properties, as the
 * Overview or the table (see {@link RecipePropertiesView}), with optional comments below. Used by
 * the recipe-search detail panel and the share viewer.
 *
 * A built-in ingredient's name in the table links to its page, unless one of `userDefinedNames`,
 * the names of the user-defined specs the recipe is calculated with, replaces it in the
 * calculation; in a new tab with `linksInNewTab`, as for {@link RecipeComments}. A built-in's
 * `profile`, its own, grades its properties.
 *
 * Above the table, with `ingredientCategory`, a {@link CategoryMix} shows the mix by category,
 * and under it `toolbarStart`, such as a version select, fills a toolbar band. `comments` renders
 * beneath the body — {@link RecipeComments} for read-only text, or the caller's editable widget.
 */
export function RecipeDetailBody({
  recipe,
  profile,
  isValidIngredient,
  ingredientCategory,
  userDefinedNames,
  persistKey,
  toolbarStart,
  comments,
  linksInNewTab = false,
}: {
  recipe: Recipe;
  profile?: Profile;
  isValidIngredient: (name: string) => boolean;
  ingredientCategory?: (name: string) => Category | undefined;
  userDefinedNames: ReadonlySet<string>;
  persistKey?: string;
  toolbarStart?: ReactNode;
  comments?: ReactNode;
  linksInNewTab?: boolean;
}) {
  return (
    <>
      <div className="@container flex flex-wrap items-start gap-6">
        <div className="min-w-50 flex-1 basis-65">
          {ingredientCategory && <CategoryMix recipe={recipe} categoryOf={ingredientCategory} />}
          {/* The toolbar acts on the table, so it sits right above it, under the mix bar */}
          {toolbarStart && (
            <div className="relative" data-testid="recipe-toolbar">
              <div className="toolbar">
                <ToolbarSpacer />
              </div>
              <div className="toolbar absolute inset-0">{toolbarStart}</div>
            </div>
          )}
          <RecipeTable
            recipe={recipe}
            isValidIngredient={isValidIngredient}
            ingredientCategory={ingredientCategory}
            ingredientHref={(name) => builtInIngredientHref(name, userDefinedNames)}
            linksInNewTab={linksInNewTab}
          />
        </div>
        <div
          className="flex max-w-90 min-w-60 flex-1 basis-60 flex-col"
          style={{ maxHeight: `${STD_COMPONENT_H_PX}px` }}
        >
          {/* Framed as a panel, unlike the recipe table beside it, so it reads as a view of the
              recipe rather than more of the table; it has no drag handle, so its name is inset.
              The frame ends at its last row, up to the column's cap, past which the view scrolls,
              so a short table leaves no empty space in it or gap before the comments. */}
          <div
            className="data-card flex min-h-0 flex-col *:min-h-0"
            data-testid="recipe-properties-frame"
          >
            <RecipePropertiesView recipe={recipe} profile={profile} persistKey={persistKey} />
          </div>
        </div>
      </div>
      {comments}
    </>
  );
}
