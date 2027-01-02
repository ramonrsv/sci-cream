"use client";

import { useId, useMemo, type ReactNode } from "react";
import Link from "next/link";

import {
  Category,
  Ingredient,
  IngredientSpecJson,
  SpecEntryJson,
  isSpecEntryAlias,
  specEntryName,
} from "@workspace/sci-cream";

import { CategoryTag } from "@/app/_elements/category-dot";
import { EntryLink } from "@/app/_elements/entry-link";
import { IngredientFigures } from "@/app/_elements/ingredient-figures";
import { IngredientParts } from "@/app/_elements/ingredient-parts";
import { IngredientSpec, SpecTitle, aliasTarget } from "@/app/_elements/ingredient-spec";
import { CompositionView } from "@/app/_elements/tables/composition";
import { TabBar, tabPanelProps } from "@/app/_elements/tabs";
import { ToolbarSpacer } from "@/app/_elements/selects/toolbar-spacer";
import { builtInIngredientPath } from "@/lib/entry-paths";
import { useIsNarrow } from "@/lib/hooks/use-is-narrow";
import { useRetainedState } from "@/lib/hooks/use-retained-state";
import { IngredientTab } from "@/lib/ingredient-tab";
import { STD_COMPONENT_H_PX } from "@/lib/styles/sizes";
import { useFreeOnReplace, useSeededWasmResources } from "@/lib/resources/wasm";
import { STATE_VAL } from "@/lib/util";
import { specDocs } from "@/lib/sci-cream/spec-docs";

/** The entry's category: a spec's own, an alias's target's, or `undefined` if not found */
export function ingredientCategory(entry: SpecEntryJson): Category | undefined {
  return isSpecEntryAlias(entry) ? aliasTarget(entry.for)?.category : entry.category;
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

/** A link to a page of documentation, over a line on what it covers */
function DocLink({ href, title, about }: { href: string; title: string; about: ReactNode }) {
  return (
    <Link href={href} className="learn-more-link">
      <span className="text-link block font-medium">{title}</span>
      <span className="text-txt-sec block text-xs">{about}</span>
    </Link>
  );
}

/**
 * What to read about the entry: the Reference's chapters on what it involves, then the rustdoc page
 * of its spec type, for every field it can have. Empty for an unrecognized spec type.
 */
function LearnMore({ entry }: { entry: SpecEntryJson }) {
  const headingId = useId();
  const docs = specDocs(entry);
  if (docs === undefined) return null;

  const { type, chapters } = docs;
  const typeLink = (
    <DocLink
      href={type.href}
      title="Every field of this spec"
      about={
        <>
          Technical reference,{" "}
          <code className="border-brd bg-page text-txt-prim rounded border px-0.75">
            {type.kind}
          </code>
        </>
      }
    />
  );
  if (chapters.length === 0) return <div className="data-card mt-3">{typeLink}</div>;

  return (
    <section className="data-card mt-3" aria-labelledby={headingId}>
      <h3 id={headingId} className="px-3 pt-2.5 pb-1 text-sm font-semibold">
        Learn more
      </h3>
      <ul>
        {chapters.map((chapter) => (
          <li key={chapter.href}>
            <DocLink {...chapter} />
          </li>
        ))}
        <li className="border-brd mt-1 border-t">{typeLink}</li>
      </ul>
    </section>
  );
}

/**
 * Shared body of an ingredient detail view: what 100 g of it is made of and a few of its figures,
 * over its spec, beside the resolved composition, with optional comments below. Used by the
 * ingredient-search detail panel and the share viewer.
 *
 * `comments` renders beneath the body. Leave out when none, which on a phone grays out their tab.
 *
 * On a phone, below `md`, the spec, the composition and the comments each get a tab. It is one
 * render tree at every width: CSS hides the other parts, so resizing remounts nothing.
 */
export function IngredientDetailBody({
  entry,
  userSpecs,
  persistKey,
  comments,
  tabRetainKey,
}: {
  entry: SpecEntryJson;
  /** The user's own specs that the entry can name, if it's theirs; see {@link IngredientSpec} */
  userSpecs?: readonly IngredientSpecJson[];
  persistKey: string;
  comments?: ReactNode;
  /** Key to retain the open tab under across navigation; see `useRetainedState`. */
  tabRetainKey?: string;
}) {
  const id = useId();
  const isNarrow = useIsNarrow();
  const [pickedTab, setPickedTab] = useRetainedState<IngredientTab>(
    tabRetainKey,
    IngredientTab.Spec,
  );
  // The pick stays through an ingredient with no comments, for the next one that has them
  const shownTab =
    pickedTab === IngredientTab.Comments && !comments ? IngredientTab.Spec : pickedTab;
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

  /** Class that hides a part on a phone unless one of `tabs`, those it shows in, is open. */
  const hiddenClass = (...tabs: IngredientTab[]) =>
    tabs.includes(shownTab) ? "" : "max-md:hidden";
  /** Attributes of the part of `tab`: a tab's panel on a phone, and nothing special when wider. */
  const panelProps = (tab: IngredientTab) => (isNarrow ? tabPanelProps(id, tab) : {});

  return (
    <>
      {isNarrow && (
        <TabBar
          id={id}
          value={shownTab}
          onChange={setPickedTab}
          tabs={[
            // All of the word from where the three labels fit in a row
            { value: IngredientTab.Spec, label: <SpecTitle fullFrom="@[288px]:inline" /> },
            { value: IngredientTab.Composition },
            { value: IngredientTab.Comments, disabled: !comments },
          ]}
          ariaLabel="Ingredient"
          // Server-rendered as if narrow, so this hides the tabs on wider screens until hydration
          className="@container md:hidden"
        />
      )}
      <div
        className={`@container flex flex-wrap items-start gap-6 ${hiddenClass(IngredientTab.Spec, IngredientTab.Composition)}`}
      >
        <div
          {...panelProps(IngredientTab.Spec)}
          className={`tab-panel min-w-50 flex-1 basis-65 ${hiddenClass(IngredientTab.Spec)}`}
        >
          {ingredient ? (
            <>
              <IngredientParts composition={ingredient.composition} />
              <IngredientFigures ingredient={ingredient} />
            </>
          ) : (
            /* Reserve the adjacent view's toolbar height so the spec lines up with it. */
            <div className="hidden md:@[484px]:block">
              <ToolbarSpacer />
            </div>
          )}
          <IngredientSpec entry={entry} userSpecs={userSpecs} />
          <LearnMore entry={entry} />
        </div>
        {/* In a tab of its own there is nothing to keep the composition short or narrow for */}
        <div
          {...panelProps(IngredientTab.Composition)}
          className={`tab-panel flex max-w-65 min-w-50 flex-1 basis-35 flex-col max-md:max-h-none! max-md:max-w-none ${hiddenClass(IngredientTab.Composition)}`}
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
      {comments && (
        <div
          {...panelProps(IngredientTab.Comments)}
          className={`tab-panel flex flex-col gap-4 ${hiddenClass(IngredientTab.Comments)}`}
        >
          {comments}
        </div>
      )}
    </>
  );
}
