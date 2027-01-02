"use client";

import Link from "next/link";

import { specEntryIntro, specEntryName, type SpecEntryJson } from "@workspace/sci-cream";

import { DetailPanelHeader } from "@/app/_components/detail-panel";
import { AddToRecipeAction } from "@/app/_elements/add-to-recipe";
import { EntitySource } from "@/app/_components/entity-search";
import { FileIntro } from "@/app/_elements/file-intro";
import {
  IngredientDetailBody,
  IngredientMetaTags,
  ingredientComments,
} from "@/app/_elements/ingredient-detail-body";
import { ShareIngredientAction } from "@/app/_elements/ingredient-share-dialog";
import { Markdown } from "@/app/_elements/markdown";
import { NAV_ITEMS } from "@/lib/nav";
import { STORAGE_KEYS } from "@/lib/storage-keys";

/**
 * A built-in ingredient's page: the ingredient search's detail, given the entry, with Add to
 * recipe, Share and a link back to the search. The page gives the entry, so it renders on the
 * server, the composition included. A built-in shows its data file's intro, collapsed.
 */
export function IngredientShareViewer({ builtIn }: { builtIn: SpecEntryJson }) {
  const name = specEntryName(builtIn);
  const intro = specEntryIntro(builtIn);
  const comments = ingredientComments(builtIn);
  const hasNotes = !!intro || !!comments;

  return (
    <div
      className="page-gutters page-margins mx-auto flex max-w-3xl flex-col gap-4"
      data-testid="ingredient-share-viewer"
    >
      <Link href={NAV_ITEMS.ingredients.href} className="quiet-link w-fit">
        All ingredients
      </Link>
      <DetailPanelHeader
        title={name}
        source={EntitySource.Embedded}
        meta={<IngredientMetaTags entry={builtIn} />}
      >
        <AddToRecipeAction name={name} />
        <ShareIngredientAction name={name} />
      </DetailPanelHeader>
      <IngredientDetailBody
        entry={builtIn}
        persistKey={STORAGE_KEYS.ingredientShareCompositionView}
        comments={
          hasNotes && (
            <>
              {intro && <FileIntro intro={intro} />}
              {comments && <Markdown text={comments} />}
            </>
          )
        }
      />
    </div>
  );
}
