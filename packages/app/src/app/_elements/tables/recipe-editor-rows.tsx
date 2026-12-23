"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  GripVertical,
  Lock,
  LockOpen,
  Replace,
  Trash2,
} from "lucide-react";

import { CompKey, comp_key_as_long_str, comp_key_as_short_str } from "@workspace/sci-cream";

import { CategoryDot, ingredientCategory } from "@/app/_elements/category-dot";
import { EntryLink } from "@/app/_elements/entry-link";
import { IngredientPicker } from "@/app/_elements/ingredient-picker";
import { Popover, PopoverButton, PopupPanel } from "@/app/_elements/popup";
import { formatCompositionValue } from "@/lib/comp-value-format";
import { IngredientRow, isLockable } from "@/lib/recipe/recipe";
import { rowDetailKeys } from "@/lib/recipe/row-detail-keys";
import { ShareLine } from "@/app/_elements/share-bar";
import { getCssColor, ingredientColor } from "@/lib/styles/colors";
import { RECIPE_EDITOR_ICON_SIZE } from "@/lib/styles/sizes";
import { standardInputStepByPercent } from "@/lib/util";

/** Size of a row's grip, a little larger than its other icons, as it stands in for a small dot */
const GRIP_ICON_SIZE = RECIPE_EDITOR_ICON_SIZE + 2;

/** Size of the icons on the buttons of a row's details */
const DETAIL_ICON_SIZE = 13;

/** Drag-and-drop id of a row: its stable key where it has one, else its slot */
export function rowDndId(row: IngredientRow): string {
  return row.key === undefined ? `slot-${row.index}` : `row-${row.key}`;
}

/** Id of the element holding a row's details, for the toggle's `aria-controls` */
function rowDetailsId(row: IngredientRow): string {
  return `recipe-row-details-${rowDndId(row)}`;
}

/** Classes of the small bordered buttons in a row's details */
const DETAIL_BUTTON_CLASSES =
  "action-button border-brd flex shrink-0 items-center gap-1 px-2 py-0.5 text-xs whitespace-nowrap";

/**
 * Classes of the text on a row's details buttons, which gives way to the icon alone in a narrow
 * panel rather than let the buttons wrap: Up and Down drop theirs first, then Lock and Remove.
 * The widths are the details' own (a container query), so they follow the panel, not the window.
 */
const DETAIL_LABEL_CLASSES = "hidden @min-[18rem]:inline";
const DETAIL_MOVE_LABEL_CLASSES = "hidden @min-[22rem]:inline";

/** What a row of the editor shows and does; the editor owns the recipe and acts on the calls */
export interface EditorRowProps {
  row: IngredientRow;
  /** The row's place among the filled rows, which `onMove` and `onRemove` count in */
  position: number;
  /** How many filled rows there are, to disable Down on the last */
  rowCount: number;
  mixTotal: number | undefined;
  hasIngredient: (name: string) => boolean;
  /** Whether rows can be locked for balancing, which only the main recipe's can */
  canLock: boolean;
  expanded: boolean;
  onToggleExpanded: () => void;
  onQuantityChange: (rowIdx: number, qtyStr: string) => void;
  /** Enter in the grams field, which on the last row opens the Add ingredient picker */
  onQuantityEnter: (position: number) => void;
  onLockToggle: (rowIdx: number) => void;
  onMove: (from: number, to: number) => void;
  onRemove: (position: number) => void;
  /** Choices for Replace, and the page of the row's ingredient, if it is a built-in with one */
  replacePicker: Omit<PickerProps, "onPick" | "placeholder">;
  onReplace: (rowIdx: number, name: string) => void;
  ingredientHref?: string;
  /** Called as the row's ingredient page is opened, in place, before the editor is left */
  onOpenIngredientPage?: () => void;
}

/** The parts of {@link IngredientPicker}'s props the editor provides */
type PickerProps = Parameters<typeof IngredientPicker>[0];

/**
 * One ingredient row of the editor, sortable by its grip: a chevron, category dot and name that
 * together toggle the row's details, then a lock and a remove button, the share of the mix, also
 * drawn as a {@link ShareLine} in its category's colour under the row, and, at the row's end, the
 * grams field, the one thing in the row to type into. The share sits between the buttons and the
 * field, so a click meant for the field doesn't land on Remove. The grip takes no space of its own:
 * it lies over the category dot, and shows in its place and colour on keyboard focus and, where
 * there is a pointer, on hover. On touch the dot stays shown and is the grip. The lock and remove
 * show on hover and on focus too, and the lock stays shown while the row is locked. With
 * `expanded`, a second table row holds the details: see {@link EditorRowDetails}.
 */
export function SortableEditorRow(props: EditorRowProps) {
  const { row, position, mixTotal, hasIngredient, canLock, expanded } = props;
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: rowDndId(row) });

  const known = hasIngredient(row.name);
  const lockable = isLockable(row, hasIngredient);
  const category = row.ingredient && ingredientCategory(row.ingredient);
  const percent =
    known && row.quantity && mixTotal
      ? formatCompositionValue((row.quantity / mixTotal) * 100)
      : "";

  return (
    <>
      <tr
        ref={setNodeRef}
        className={`group h-7.75 ${isDragging ? "relative z-30 shadow-md" : ""}`}
        style={{ transform: CSS.Translate.toString(transform), transition }}
        data-testid={`recipe-row-${row.index}`}
        data-row-key={row.key}
      >
        <td className="list-cell relative max-w-0">
          <div className="relative flex items-center">
            {/* Grip: over the dot, centered on it, before the disclosure for Tab. A click on it
                drags rather than toggling details, so it is kept to a little more than the dot. */}
            <button
              type="button"
              ref={setActivatorNodeRef}
              className="group/grip absolute inset-y-0 left-4.5 z-10 flex w-3 cursor-grab touch-none items-center justify-center active:cursor-grabbing"
              style={{ color: category ? getCssColor(ingredientColor(category)) : undefined }}
              title="Drag to reorder"
              aria-label={`Reorder ${row.name || "row"}: drag, or press Space then the arrow keys`}
              data-row-grip
              data-testid={`recipe-row-${row.index}-grip`}
              {...attributes}
              {...listeners}
            >
              <GripVertical
                size={GRIP_ICON_SIZE}
                strokeWidth={2.5}
                fill="currentColor"
                className={`shrink-0 opacity-0 group-hover:opacity-100 group-focus-visible/grip:opacity-100 ${
                  category ? "" : "text-secondary"
                }`}
                aria-hidden
              />
            </button>
            {/* Disclosure: chevron, dot and name are one button, so the name opens details too */}
            <button
              type="button"
              className="flex min-w-0 flex-1 cursor-pointer items-center self-stretch pl-1 text-left"
              onClick={props.onToggleExpanded}
              aria-expanded={expanded}
              aria-controls={rowDetailsId(row)}
              aria-label={`${expanded ? "Hide" : "Show"} details of ${row.name || "row"}${
                known ? "" : ", which isn't an ingredient"
              }`}
              data-testid={`recipe-row-${row.index}-expand`}
            >
              <ChevronRight
                size={RECIPE_EDITOR_ICON_SIZE}
                className={`text-secondary mr-0.5 shrink-0 transition-transform ${
                  expanded ? "rotate-90" : ""
                }`}
                aria-hidden
              />
              {/* Gives way to the grip drawn over it */}
              <CategoryDot
                category={category}
                className="group-hover:invisible group-has-[[data-row-grip]:focus-visible]:invisible"
              />
              <span
                className={`min-w-0 flex-1 truncate px-1.5 ${
                  known ? "text-txt-prim" : "text-red-500 underline decoration-dotted"
                }`}
                title={
                  known ? row.name : `${row.name || "This row"} isn't an ingredient: replace it`
                }
                data-testid={`recipe-row-${row.index}-name`}
              >
                {row.name || "—"}
              </span>
            </button>
            {/* Lock toggle: on hover like remove, and always shown while the row is locked. On
                touch it shows only while locked; the details' Lock button locks it there. */}
            {canLock && (lockable || row.locked) && (
              <RowIconButton
                onClick={() => props.onLockToggle(row.index)}
                title={
                  row.locked
                    ? "Locked: held at this amount while balancing (click to unlock)"
                    : "Lock: hold this amount fixed while balancing"
                }
                ariaLabel={`${row.locked ? "Unlock" : "Lock"} ${row.name}`}
                ariaPressed={!!row.locked}
                testId={`recipe-row-${row.index}-lock-toggle`}
                className={
                  row.locked
                    ? ""
                    : "opacity-0 group-hover:opacity-60 focus-visible:opacity-100 pointer-coarse:hidden"
                }
              >
                {row.locked ? (
                  <Lock size={RECIPE_EDITOR_ICON_SIZE} aria-hidden />
                ) : (
                  <LockOpen size={RECIPE_EDITOR_ICON_SIZE} aria-hidden />
                )}
              </RowIconButton>
            )}
            {/* Quick remove for a mouse: hidden on touch, where the details hold Remove */}
            <RowIconButton
              onClick={() => props.onRemove(position)}
              title="Remove"
              ariaLabel={`Remove ${row.name || "row"}`}
              testId={`recipe-row-${row.index}-remove`}
              className="opacity-0 group-hover:opacity-60 focus-visible:opacity-100 pointer-coarse:hidden"
            >
              <Trash2 size={RECIPE_EDITOR_ICON_SIZE} aria-hidden />
            </RowIconButton>
          </div>
          {known && category && row.quantity && mixTotal ? (
            <ShareLine
              fraction={row.quantity / mixTotal}
              color={getCssColor(ingredientColor(category))}
            />
          ) : null}
        </td>
        <td className="list-cell comp-val text-txt-sec px-1">{percent}</td>
        <td className="list-cell">
          {/* A number field, for its arrows and checks, that asks a phone for a keypad with a
              decimal point: some, such as an iPhone, show a full keyboard for a number field */}
          <input
            type="number"
            inputMode="decimal"
            value={row.quantity?.toString() || ""}
            onChange={(e) => props.onQuantityChange(row.index, e.target.value)}
            onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
              if (e.key === "Enter") props.onQuantityEnter(position);
            }}
            placeholder=""
            step={standardInputStepByPercent(row.quantity, 2.5, 10)}
            min={0}
            aria-label={`${row.name || "Row"} grams`}
            data-testid={`recipe-row-${row.index}-qty`}
            className={`filled-input spin-on-focus w-full py-0.75 text-right font-mono ${
              row.quantity !== undefined && !known
                ? "-outline-offset-2 outline-red-400 outline-solid focus:ring-red-400"
                : ""
            }`}
          />
        </td>
      </tr>
      {expanded && !isDragging && <EditorRowDetails {...props} />}
    </>
  );
}

/** A small icon button inside a row's name cell; the Total row lines its lock-all up with them */
export function RowIconButton({
  onClick,
  title,
  ariaLabel,
  ariaPressed,
  testId,
  className = "",
  children,
}: {
  onClick: () => void;
  title: string;
  ariaLabel: string;
  ariaPressed?: boolean;
  testId: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={`action-button mr-0.5 flex shrink-0 items-center px-0.5 py-0 ${className}`}
      onClick={onClick}
      title={title}
      aria-label={ariaLabel}
      aria-pressed={ariaPressed}
      data-testid={testId}
    >
      {children}
    </button>
  );
}

/**
 * A row's details, a table row across all columns under it. Its first line replaces the row's
 * ingredient, keeping the grams, and its second locks it for balancing, moves it up or down, and,
 * at the far end, removes it. Neither line wraps: in a narrow panel the buttons drop their text for
 * their icons, so Remove stays put. Then what the ingredient is, with a link to its page, which
 * opens in place, as the app's other links to entry pages do, and a few figures per 100 g of it.
 * Later per-ingredient controls, such as the balancer's bounds for the row, belong here too.
 */
function EditorRowDetails({
  row,
  position,
  rowCount,
  hasIngredient,
  canLock,
  onLockToggle,
  onMove,
  onRemove,
  replacePicker,
  onReplace,
  ingredientHref,
  onOpenIngredientPage,
}: EditorRowProps) {
  const known = hasIngredient(row.name);
  const lockable = isLockable(row, hasIngredient);
  const info = replacePicker.ingredients.find(({ name }) => name === row.name);

  return (
    <tr id={rowDetailsId(row)} data-testid={`recipe-row-${row.index}-details`}>
      <td colSpan={3} className="list-cell bg-page px-2 py-2">
        <div className="@container flex flex-col gap-2">
          <Popover className="flex">
            <PopoverButton
              className="boxed-input text-secondary flex w-full cursor-pointer items-center gap-1.5 px-2 py-1 text-left text-xs"
              title="Pick another ingredient for this row, keeping its grams"
              data-testid={`recipe-row-${row.index}-replace`}
            >
              <Replace size={DETAIL_ICON_SIZE} className="shrink-0" aria-hidden />
              <span className="truncate">Replace with another ingredient…</span>
            </PopoverButton>
            <PopupPanel
              anchor={{ to: "bottom start", gap: 4, padding: 8 }}
              className="flex w-(--button-width) max-w-[calc(100vw-16px)] min-w-72 flex-col"
            >
              {({ close }) => (
                <IngredientPicker
                  {...replacePicker}
                  placeholder="Replace with…"
                  onPick={(name) => {
                    onReplace(row.index, name);
                    close();
                  }}
                />
              )}
            </PopupPanel>
          </Popover>
          <div className="flex items-center gap-1.5">
            {canLock && (
              <button
                type="button"
                className={`${DETAIL_BUTTON_CLASSES} ${row.locked ? "border-amber-500" : ""}`}
                onClick={() => onLockToggle(row.index)}
                disabled={!lockable}
                aria-pressed={!!row.locked}
                aria-label={`${row.locked ? "Unlock" : "Lock"} ${row.name || "row"} for balancing`}
                title={
                  !lockable
                    ? "Enter an amount to lock this ingredient"
                    : row.locked
                      ? "Held at this amount while balancing (click to unlock)"
                      : "Hold this amount fixed while balancing the rest"
                }
                data-testid={`recipe-row-${row.index}-lock`}
              >
                {row.locked ? (
                  <Lock size={DETAIL_ICON_SIZE} aria-hidden />
                ) : (
                  <LockOpen size={DETAIL_ICON_SIZE} aria-hidden />
                )}
                <span className={DETAIL_LABEL_CLASSES}>
                  {row.locked ? "Locked for balancing" : "Lock for balancing"}
                </span>
              </button>
            )}
            <button
              type="button"
              className={DETAIL_BUTTON_CLASSES}
              onClick={() => onMove(position, position - 1)}
              disabled={position === 0}
              aria-label={`Move ${row.name || "row"} up`}
              title="Move up"
              data-testid={`recipe-row-${row.index}-up`}
            >
              <ArrowUp size={DETAIL_ICON_SIZE} aria-hidden />
              <span className={DETAIL_MOVE_LABEL_CLASSES}>Up</span>
            </button>
            <button
              type="button"
              className={DETAIL_BUTTON_CLASSES}
              onClick={() => onMove(position, position + 1)}
              disabled={position === rowCount - 1}
              aria-label={`Move ${row.name || "row"} down`}
              title="Move down"
              data-testid={`recipe-row-${row.index}-down`}
            >
              <ArrowDown size={DETAIL_ICON_SIZE} aria-hidden />
              <span className={DETAIL_MOVE_LABEL_CLASSES}>Down</span>
            </button>
            <button
              type="button"
              className={`${DETAIL_BUTTON_CLASSES} ml-auto text-red-500`}
              onClick={() => onRemove(position)}
              aria-label={`Remove ${row.name || "row"}`}
              title="Remove"
              data-testid={`recipe-row-${row.index}-details-remove`}
            >
              <Trash2 size={DETAIL_ICON_SIZE} aria-hidden />
              <span className={DETAIL_LABEL_CLASSES}>Remove</span>
            </button>
          </div>
          {known ? (
            <>
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs">
                {info?.category && <span className="meta-tag">{info.category}</span>}
                {info?.aliasFor && (
                  <span className="text-secondary">Alias for {info.aliasFor}</span>
                )}
                {info?.userDefined && <span className="text-secondary">Your ingredient</span>}
                {ingredientHref && (
                  <span className="ml-auto">
                    <EntryLink href={ingredientHref} onClick={onOpenIngredientPage}>
                      Ingredient page
                    </EntryLink>
                  </span>
                )}
              </div>
              <RowDetailFigures key={row.name} row={row} />
            </>
          ) : (
            <div className="text-xs text-red-500">
              {row.name ? `No ingredient is named “${row.name}”.` : "This row has no ingredient."}{" "}
              Replace it to use it, or remove it.
            </div>
          )}
        </div>
      </td>
    </tr>
  );
}

/**
 * A few of the row ingredient's figures per 100 g, from its WASM `Composition`, the figures that
 * matter most for its category, see {@link rowDetailKeys}, each with its full name on hover.
 */
function RowDetailFigures({ row }: { row: IngredientRow }) {
  const [figures] = useState(() => {
    // The getter hands back a copy of the WASM object, so it is read once and freed.
    const ingredient = row.ingredient;
    if (ingredient === undefined) return [];
    const composition = ingredient.composition;
    try {
      const get = (key: CompKey) => composition.get(key);
      return rowDetailKeys(ingredientCategory(ingredient), get).map((key) => ({
        key,
        label: comp_key_as_short_str(key),
        name: comp_key_as_long_str(key),
        value: formatCompositionValue(get(key)),
      }));
    } finally {
      composition.free();
    }
  });

  if (figures.length === 0) return null;
  return (
    <div>
      <div
        className="grid grid-cols-5 gap-1 text-xs"
        data-testid={`recipe-row-${row.index}-figures`}
      >
        {figures.map(({ key, label, name, value }) => (
          <div key={key} className="bg-surface rounded-md px-1.5 py-1" title={name}>
            <div className="text-secondary truncate">{label}</div>
            <div className="text-txt-prim font-mono">{value.trim()}</div>
          </div>
        ))}
      </div>
      <div className="text-secondary mt-1 text-xs">Per 100 g of the ingredient</div>
    </div>
  );
}
