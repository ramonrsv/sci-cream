"use client";

import type { Dispatch, SetStateAction } from "react";
import { GripVertical } from "lucide-react";

import { RecipeContextState } from "@/lib/recipe/recipe";
import { RecipeEditor } from "@/app/_elements/tables/recipe";
import { DRAG_HANDLE_ICON_SIZE } from "@/lib/styles/sizes";
import { STORAGE_KEYS } from "@/lib/storage-keys";

/**
 * Calculator-page panel wrapping {@link RecipeEditor} with grid-layout chrome and a drag handle.
 * `batchSizeState` threads the page-owned batch size, which Balancing also reads.
 */
export function RecipeEditorPanel({
  recipeCtxState,
  onUserQuantityEdit,
  batchSizeState,
}: {
  recipeCtxState: RecipeContextState;
  onUserQuantityEdit?: () => void;
  batchSizeState: [number | undefined, Dispatch<SetStateAction<number | undefined>>];
}) {
  return (
    <div id="recipe-editor-panel" className="grid-component h-full w-full min-w-50">
      <RecipeEditor
        recipeCtxState={recipeCtxState}
        onUserQuantityEdit={onUserQuantityEdit}
        batchSizeState={batchSizeState}
        persistKey={STORAGE_KEYS.recipeEditorPanel}
        toolbarPrefix={<GripVertical size={DRAG_HANDLE_ICON_SIZE} className="drag-handle" />}
      />
    </div>
  );
}
