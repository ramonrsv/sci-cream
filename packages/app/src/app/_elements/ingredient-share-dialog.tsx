"use client";

import { Share2 } from "lucide-react";

import { CopyableField } from "@/app/_elements/copyable-field";
import { Popover, PopoverButton, PopupPanel } from "@/app/_elements/popup";
import { builtInIngredientUrl } from "@/lib/built-in-link";
import { DETAIL_PANEL_ACTION_ICON_SIZE } from "@/lib/styles/sizes";

/** Share dialog body: the ingredient's link by name, read from the window when the popup opens. */
function ShareIngredientDialogBody({ name }: { name: string }) {
  return (
    <div className="flex w-80 flex-col gap-3 p-3">
      <span className="font-semibold">Share ingredient</span>
      <p className="text-secondary text-xs leading-relaxed">
        Anyone with the link can view this built-in ingredient. It links by name, so it shows the
        ingredient as the app has it when opened.
      </p>
      <CopyableField
        label="Link"
        value={builtInIngredientUrl(name, window.location.origin)}
        copyLabel="Copy link"
        testId="share-link"
      />
    </div>
  );
}

/** Share action for a built-in ingredient: an icon button opening a popup with its link by name. */
export function ShareIngredientAction({ name }: { name: string }) {
  // `flex` on the Popover wrapper lets the button fill it, matching sibling buttons' height.
  return (
    <Popover className="flex">
      <PopoverButton
        className="action-button px-2 py-0.5 text-sm"
        title="Share ingredient"
        aria-label="Share ingredient"
        data-testid="share-ingredient-button"
      >
        <Share2 size={DETAIL_PANEL_ACTION_ICON_SIZE} />
      </PopoverButton>
      <PopupPanel data-testid="share-dialog">
        <ShareIngredientDialogBody name={name} />
      </PopupPanel>
    </Popover>
  );
}
