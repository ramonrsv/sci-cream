"use client";

import { Check, LayoutDashboard, RotateCcw } from "lucide-react";

import { LAYOUT_EDIT_ICON_SIZE } from "@/lib/styles/sizes";
import { clearStoredLayouts, dispatchLayoutReset } from "@/lib/calculator-layout";

/** What the editing hint at the foot of the calculator says, while the layout is being edited */
export const LAYOUT_EDIT_HINT =
  "Drag a panel by its grip to move it, or a corner to resize it. Press Done or Esc to finish.";

/** Ask first, then clear the stored calculator layout and tell the calculator to revert to it */
function resetLayout() {
  if (!window.confirm("Reset the calculator layout to its default arrangement?")) return;
  clearStoredLayouts();
  dispatchLayoutReset();
}

/**
 * The header's calculator layout buttons: Edit layout at rest, which lets panels be moved and
 * resized, then Reset and Done while editing. A divider separates them from the buttons after.
 */
export function LayoutEditControls({
  editing,
  onEditingChange,
}: {
  editing: boolean;
  onEditingChange: (editing: boolean) => void;
}) {
  return (
    <>
      {editing ? (
        <>
          <span className="text-txt-sec mr-1 hidden items-center gap-1.5 text-sm font-medium sm:flex">
            <span className="size-1.75 rounded-full bg-blue-500" aria-hidden />
            Editing layout
          </span>
          <button
            type="button"
            id="reset-layout-button"
            title="Reset calculator layout"
            aria-label="Reset calculator layout"
            className="layout-edit-button"
            onClick={resetLayout}
          >
            <RotateCcw size={LAYOUT_EDIT_ICON_SIZE} aria-hidden />
            <span className="hidden sm:inline">Reset</span>
          </button>
          <button
            type="button"
            id="done-editing-layout-button"
            title="Done"
            aria-label="Done"
            className="layout-done-button"
            onClick={() => onEditingChange(false)}
          >
            <Check size={LAYOUT_EDIT_ICON_SIZE} strokeWidth={2.5} aria-hidden />
            <span className="hidden sm:inline">Done</span>
          </button>
        </>
      ) : (
        <button
          type="button"
          id="edit-layout-button"
          title="Edit layout"
          aria-label="Edit layout"
          className="layout-edit-button"
          onClick={() => onEditingChange(true)}
        >
          <LayoutDashboard size={LAYOUT_EDIT_ICON_SIZE} aria-hidden />
          <span className="hidden sm:inline">Edit layout</span>
        </button>
      )}
      <span className="header-divider" aria-hidden />
    </>
  );
}
