"use client";

import { ReactNode, useEffect, useState } from "react";
import Link from "next/link";
import { Calculator, Maximize2, Pencil, Trash } from "lucide-react";

import { EntitySource } from "@/app/_components/entity-search";
import { ActionGroup, ActionGroupButton } from "@/app/_elements/action-group";
import { MarkdownField } from "@/app/_elements/markdown";
import { Popover, PopoverButton, PopupPanel } from "@/app/_elements/popup";
import { SlotMark } from "@/app/_elements/selects/recipe-select";
import { DETAIL_PANEL_ACTION_ICON_SIZE } from "@/lib/styles/sizes";

/**
 * Header row for a detail panel: title and source badge on the left, optional `meta` badges next
 * to the source tag, and `children` rendered as right-aligned action buttons. In a panel too
 * narrow for both, the actions wrap below the title rather than squeezing it, flush right as a
 * `PanelHeader`'s trailing actions do, and wrap among themselves if they still don't fit.
 *
 * Used by consumers of {@link EntitySearch}'s `renderDetailPanel` to keep a consistent header
 * shape across different entity types without forcing the shell to know about per-entity actions.
 */
export function DetailPanelHeader({
  title,
  source,
  meta,
  children,
}: {
  title: string;
  source: EntitySource.Embedded | EntitySource.Saved;
  meta?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="text-primary text-base font-semibold">{title}</h2>
        <div className="flex flex-wrap items-center gap-2">
          {meta}
          <span className="meta-tag">
            {source === EntitySource.Embedded ? "built-in" : "saved"}
          </span>
        </div>
      </div>
      {children && (
        <div
          className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-1"
          data-testid="detail-panel-actions"
        >
          {children}
        </div>
      )}
    </div>
  );
}

/** Expand-icon link from an entry's detail panel to its page of its own, labelled `label`. */
export function OpenPageAction({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      title={label}
      aria-label={label}
      className="action-button px-2 py-0.5 text-sm"
    >
      <Maximize2 size={DETAIL_PANEL_ACTION_ICON_SIZE} />
    </Link>
  );
}

/**
 * Load buttons in an {@link ActionGroup} led by a calculator icon and `label`, one per slot (slot 0
 * without `slots`), each loading straight into it. A button shows its slot's mark and short name,
 * as the editor's slot toggle does, and is named in full for readers, as in "Load into Ref A".
 */
export function LoadAction({
  onLoad,
  slots = [0],
  slotLabel = String,
  label = "Load into",
}: {
  onLoad: (slot: number) => void;
  slots?: number[];
  slotLabel?: (slot: number) => string;
  label?: string;
}) {
  return (
    <ActionGroup
      ariaLabel={label}
      icon={<Calculator size={DETAIL_PANEL_ACTION_ICON_SIZE - 2} />}
      label={label}
      surface="raised"
      testId="load-action"
    >
      {slots.map((slot) => {
        const name = slotLabel(slot);
        return (
          <ActionGroupButton
            key={slot}
            mark={<SlotMark idx={slot} />}
            onClick={() => onLoad(slot)}
            title={`${label} ${name}`}
            testId={`load-action-slot-${slot}`}
          >
            {name.replace(/^Ref\s*/, "").trim() || name}
          </ActionGroupButton>
        );
      })}
    </ActionGroup>
  );
}

/** Trash-icon delete button with a `window.confirm` prompt, gated on the user's confirmation */
export function DeleteAction({
  onDelete,
  confirmText,
  label = "Delete",
  iconSize = DETAIL_PANEL_ACTION_ICON_SIZE,
  testId,
}: {
  onDelete: () => void | Promise<void>;
  confirmText: string;
  label?: string;
  iconSize?: number;
  testId?: string;
}) {
  const handleClick = async () => {
    if (!window.confirm(confirmText)) return;
    await onDelete();
  };
  return (
    <button
      onClick={() => void handleClick()}
      title={label}
      aria-label={label}
      className="action-button px-2 py-0.5 text-sm"
      data-testid={testId}
    >
      <Trash size={iconSize} />
    </button>
  );
}

/**
 * Per-comments editor: a {@link MarkdownField} (rich text, or its markdown source) seeded from
 * `initialValue`, plus a Save button. State is component-owned by design; parents remount it via a
 * `key` tied to the active entry/version to reseed the field when the underlying record changes.
 */
export function EditableComments({
  initialValue,
  onSave,
  ariaLabel = "Comments",
  placeholder = "Add comments…",
  boxClassName = "min-h-20",
  persistKey,
  onUnsavedChange,
}: {
  initialValue: string;
  onSave: (value: string) => void | Promise<void>;
  ariaLabel?: string;
  placeholder?: string;
  /** Extra classes merged onto the field's editing box; callers use this to tune its height. */
  boxClassName?: string;
  /** Persistence root for the field's rich/source mode; see {@link MarkdownField}. */
  persistKey?: string;
  /** Called with whether there are edits to save, on mounting and as that changes. */
  onUnsavedChange?: (unsaved: boolean) => void;
}) {
  const [edited, setEdited] = useState<string>(initialValue);
  const unsaved = edited !== initialValue;
  useEffect(() => onUnsavedChange?.(unsaved), [onUnsavedChange, unsaved]);

  return (
    <div className="flex flex-col gap-2">
      <MarkdownField
        value={edited}
        onChange={setEdited}
        ariaLabel={ariaLabel}
        placeholder={placeholder}
        boxClassName={boxClassName}
        persistKey={persistKey}
      />
      <button
        onClick={() => void onSave(edited)}
        className="action-button self-end px-2 py-0.5 text-sm"
      >
        Save comments
      </button>
    </div>
  );
}

/**
 * Popup form for a version's name and label; reseeds fresh on every open, no `key` needed.
 * Save is disabled while `validateName` flags the name, or nothing has changed.
 */
function EditVersionDetailsForm({
  initialName,
  initialLabel,
  namePlaceholder,
  validateName,
  onSave,
  close,
}: {
  initialName: string;
  initialLabel: string;
  namePlaceholder?: string;
  validateName?: (value: string) => string | undefined;
  onSave: (details: { name: string; label: string }) => void | Promise<void>;
  close: () => void;
}) {
  const [name, setName] = useState<string>(initialName);
  const [label, setLabel] = useState<string>(initialLabel);

  const nameError = validateName?.(name);
  const unchanged = name.trim() === initialName.trim() && label.trim() === initialLabel.trim();

  const handleSave = async () => {
    await onSave({ name, label });
    close();
  };

  return (
    <div className="flex w-64 flex-col gap-0 p-3">
      <span className="text-primary mb-2 text-sm font-semibold">Version details</span>
      <div className="flex items-center gap-1.5">
        <span className="text-secondary text-xs">Name</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={namePlaceholder}
          aria-label="Version name"
          aria-invalid={nameError !== undefined}
          title={nameError}
          className={`boxed-input my-1 w-11 px-1.5 py-0.5 text-center text-sm ${
            nameError ? "outline-2 -outline-offset-2 outline-red-400 outline-solid" : ""
          }`}
        />
      </div>
      <div className="flex items-center gap-1.5">
        <span className="text-secondary text-xs">Label</span>
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="e.g. first cut"
          aria-label="Version label"
          className="boxed-input my-1 min-w-0 flex-1 px-1.5 py-0.5 text-sm"
        />
      </div>
      <button
        onClick={() => void handleSave()}
        disabled={nameError !== undefined || unchanged}
        title={nameError}
        className="action-button self-end px-2 py-0.5 text-sm"
      >
        Save details
      </button>
    </div>
  );
}

/** Edit-version-details action: a button opening a popup to rename/relabel the current version. */
export function EditVersionDetailsAction({
  initialName,
  initialLabel,
  namePlaceholder,
  validateName,
  onSave,
  iconSize = DETAIL_PANEL_ACTION_ICON_SIZE,
}: {
  initialName: string;
  initialLabel: string;
  namePlaceholder?: string;
  validateName?: (value: string) => string | undefined;
  onSave: (details: { name: string; label: string }) => void | Promise<void>;
  iconSize?: number;
}) {
  return (
    <Popover className="flex">
      <PopoverButton
        className="action-button px-2 py-0.5 text-sm"
        title="Edit version name and label"
        aria-label="Edit version details"
      >
        <Pencil size={iconSize} />
      </PopoverButton>
      <PopupPanel>
        {({ close }) => (
          <EditVersionDetailsForm
            initialName={initialName}
            initialLabel={initialLabel}
            namePlaceholder={namePlaceholder}
            validateName={validateName}
            onSave={onSave}
            close={close}
          />
        )}
      </PopupPanel>
    </Popover>
  );
}
