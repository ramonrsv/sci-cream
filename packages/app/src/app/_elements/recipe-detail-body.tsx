"use client";

import { type ReactNode, useId } from "react";

import { RecipeTable } from "@/app/_elements/tables/recipe";
import { CategoryMix } from "@/app/_elements/category-mix";
import { RecipePropertiesView } from "@/app/_elements/recipe-properties";
import { ToolbarSpacer } from "@/app/_elements/selects/toolbar-spacer";
import { Markdown } from "@/app/_elements/markdown";
import { TabBar, tabPanelProps } from "@/app/_elements/tabs";
import { builtInIngredientHref } from "@/lib/built-in-link";
import { useIsNarrow } from "@/lib/hooks/use-is-narrow";
import { useRetainedState } from "@/lib/hooks/use-retained-state";
import { STD_COMPONENT_H_PX } from "@/lib/styles/sizes";
import type { Recipe } from "@/lib/recipe/recipe";
import { RecipeTab } from "@/lib/recipe/tab";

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
 * Leave it out when there are none, which on a phone grays out their tab.
 *
 * On a phone, below `md`, the ingredients, the properties and the comments each get a tab, unless
 * `phoneTabs` is false. It is one render tree at every width: CSS hides the other parts, so what is
 * typed in the comments is there on going back to them, and resizing remounts nothing.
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
  phoneTabs = true,
  tabRetainKey,
  unsavedComments = false,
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
  /** Whether a phone shows the parts in tabs, rather than one under the other. */
  phoneTabs?: boolean;
  /** Key to retain the open tab under across navigation; see `useRetainedState`. */
  tabRetainKey?: string;
  /** Whether the comments hold edits that aren't saved, which marks their tab. */
  unsavedComments?: boolean;
}) {
  const id = useId();
  const isNarrow = useIsNarrow();
  const [pickedTab, setPickedTab] = useRetainedState<RecipeTab>(
    tabRetainKey,
    RecipeTab.Ingredients,
  );
  // The pick stays through a recipe with no comments, for the next one that has them
  const shownTab =
    pickedTab === RecipeTab.Comments && !comments ? RecipeTab.Ingredients : pickedTab;

  /** Class that hides a part on a phone unless one of `tabs`, those it shows in, is open. */
  const hiddenClass = (...tabs: RecipeTab[]) =>
    phoneTabs && !tabs.includes(shownTab) ? "max-md:hidden" : "";
  /** Attributes of the part of `tab`: a tab's panel on a phone, and nothing special when wider. */
  const panelProps = (tab: RecipeTab) => (phoneTabs && isNarrow ? tabPanelProps(id, tab) : {});

  return (
    <>
      {phoneTabs && isNarrow && (
        <TabBar
          id={id}
          value={shownTab}
          onChange={setPickedTab}
          tabs={[
            { value: RecipeTab.Ingredients },
            { value: RecipeTab.Properties },
            { value: RecipeTab.Comments, disabled: !comments, unsaved: unsavedComments },
          ]}
          ariaLabel="Recipe"
          // Server-rendered as if narrow, so this hides the tabs on wider screens until hydration
          className="md:hidden"
        />
      )}
      <div
        className={`@container flex flex-wrap items-start gap-6 ${hiddenClass(RecipeTab.Ingredients, RecipeTab.Properties)}`}
      >
        <div
          {...panelProps(RecipeTab.Ingredients)}
          className={`tab-panel min-w-50 flex-1 basis-65 ${hiddenClass(RecipeTab.Ingredients)}`}
        >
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
        {/* In a tab of its own there is nothing to keep the properties short or narrow for */}
        <div
          {...panelProps(RecipeTab.Properties)}
          className={`tab-panel flex max-w-90 min-w-60 flex-1 basis-60 flex-col ${phoneTabs ? "max-md:max-h-none! max-md:max-w-none" : ""} ${hiddenClass(RecipeTab.Properties)}`}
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
      {comments && (
        <div
          {...panelProps(RecipeTab.Comments)}
          className={`tab-panel flex flex-col gap-4 ${hiddenClass(RecipeTab.Comments)}`}
        >
          {comments}
        </div>
      )}
    </>
  );
}
