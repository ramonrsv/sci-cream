"use client";

import { Check, Plus, Trash2 } from "lucide-react";

import { RecipeBadge, categoryChipStyle } from "@/app/_elements/tables/batch-checklist";
import { MarkdownField } from "@/app/_elements/markdown";
import { Popover, PopoverButton, PopupPanel } from "@/app/_elements/popup";
import { RecipePicker, useRecentRecipes } from "@/app/_elements/recipe-picker";
import { Select, type SelectOption } from "@/app/_elements/selects/select";
import { VersionBadge } from "@/app/_elements/version-badge";
import {
  MAX_BATCH_RECIPES,
  type Batch,
  batchRecipeColor,
  batchRecipeLetter,
  displayVersion,
} from "@/lib/batch/batch";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import { formatVersionOption } from "@/lib/recipe/version";
import { CATEGORY_COLORS, type CategoryColor, categoryColorName } from "@/lib/styles/colors";
import { colorForPosition, recordColorPick } from "@/lib/batch/colors";
import {
  type BatchSelection,
  type RecipeSnapshot,
  type AddableRecipe,
  type VersionChoice,
  findVersionChoice,
  sourceHoldsRecipe,
} from "@/lib/batch/builder";
import { BATCH_ADD_RECIPE_ICON_SIZE, RECIPE_PICKER_POPUP_W } from "@/lib/styles/sizes";
import { verifyDefined } from "@/lib/util";

/** Add recipe's button: outlined and full width, like the recipe editor's Add ingredient */
const ADD_RECIPE_BUTTON_CLASS =
  "action-button border-brd flex min-w-0 flex-1 items-center justify-center gap-1.5 px-2 py-1 font-medium";

/** Add recipe's picker: the button's width, kept on screen; wider screens cap it as well */
const ADD_RECIPE_POPUP_CLASS = "flex w-(--button-width) max-w-[calc(100vw-16px)] min-w-72 flex-col";

/** Color picker worn by the recipe's own badge, which already shows the color. */
function ColorPicker({
  index,
  color,
  onPick,
}: {
  index: number;
  color: CategoryColor;
  onPick: (color: CategoryColor) => void;
}) {
  const label = `Recipe ${batchRecipeLetter(index)} container color: ${categoryColorName(color)}`;

  return (
    <Popover className="flex">
      {/* Flex, or the badge sits on the text baseline with the descender space beneath it. */}
      <PopoverButton
        className="flex cursor-pointer items-center rounded"
        title={label}
        aria-label={label}
        data-testid="builder-color-button"
      >
        <RecipeBadge index={index} color={color} />
      </PopoverButton>
      {/* Opens rightward: the badge is the row's left edge, with no room to align the panel end */}
      <PopupPanel anchor={{ to: "bottom start", gap: 4, padding: 8 }} className="p-2">
        {({ close }) => (
          <div className="grid grid-cols-5 gap-1" data-testid="builder-color-choices">
            {CATEGORY_COLORS.map((choice) => (
              <button
                key={choice}
                type="button"
                onClick={() => {
                  onPick(choice);
                  close();
                }}
                aria-pressed={choice === color}
                className="action-button flex items-center justify-center p-1"
                title={categoryColorName(choice)}
                aria-label={categoryColorName(choice)}
                data-testid={`builder-color-${categoryColorName(choice)}`}
              >
                <ColorSwatch color={choice} selected={choice === color} />
              </button>
            ))}
          </div>
        )}
      </PopupPanel>
    </Popover>
  );
}

/** A square of one color, checked when it is the current choice. */
function ColorSwatch({ color, selected = false }: { color: CategoryColor; selected?: boolean }) {
  const chip = categoryChipStyle(color);
  return (
    <span
      className={`recipe-badge ${chip.className}`}
      style={chip.style}
      aria-hidden
      data-testid={`color-swatch-${categoryColorName(color)}`}
    >
      {selected && <Check size={12} strokeWidth={3} />}
    </span>
  );
}

/** The row's versions as {@link Select} options, keyed by position; 0 is the latest. */
function versionOptions(versions: RecipeSnapshot[]): SelectOption<number>[] {
  return versions.map((entry, order) => {
    const versionName = displayVersion(entry.version);
    verifyDefined(versionName, "a version choice must offer identifiable versions");
    return {
      value: order,
      label: formatVersionOption(String(versionName), {
        isLatest: order === 0,
        ...(entry.rating === undefined ? {} : { rating: entry.rating }),
      }),
    };
  });
}

/** One row of the builder: the chosen recipe, its total, and a remove control. */
function BuilderRow({
  name,
  version,
  versionChoice,
  total,
  index,
  color,
  onPickColor,
  onPickVersion,
  onRemove,
}: {
  name: string;
  version?: string | number;
  /** The versions this row can switch between, when its live source offers a choice. */
  versionChoice?: VersionChoice;
  total: number;
  index: number;
  color: CategoryColor;
  onPickColor: (color: CategoryColor) => void;
  onPickVersion: (entry: RecipeSnapshot) => void;
  onRemove: () => void;
}) {
  return (
    <li
      className="border-brd flex items-center gap-2 border-b py-1.5 last:border-b-0"
      data-testid={`builder-row-${String(index)}`}
    >
      <ColorPicker index={index} color={color} onPick={onPickColor} />
      <span className="flex min-w-0 flex-1 items-center gap-1">
        <span className="text-primary min-w-0 truncate text-sm">{name}</span>
        {versionChoice ? (
          <Select
            value={versionChoice.versions.indexOf(versionChoice.current)}
            onChange={(order) => onPickVersion(versionChoice.versions[order])}
            options={versionOptions(versionChoice.versions)}
            ariaLabel={`Recipe ${batchRecipeLetter(index)} version`}
            title={`Recipe ${batchRecipeLetter(index)} version (v${String(
              displayVersion(versionChoice.current.version),
            )})`}
            className="min-w-0 shrink truncate"
          />
        ) : (
          version !== undefined && (
            <VersionBadge version={version} title={`Weighing version ${String(version)}`} />
          )
        )}
      </span>
      <span className="text-secondary comp-val text-xs tabular-nums">
        {Number(total.toFixed(1))} g
      </span>
      <button
        type="button"
        onClick={onRemove}
        className="action-button px-1 py-0.5"
        title={`Remove ${name}`}
        aria-label={`Remove ${name}`}
        data-testid={`builder-remove-${String(index)}`}
      >
        <Trash2 size={14} />
      </button>
    </li>
  );
}

/**
 * Owner-mode batch builder: pick recipes from the calculator slots or saved versions and set the
 * batch metadata. Edits the {@link BatchSelection}; the {@link Batch} is derived.
 */
export function BatchBuilder({
  selection,
  batch,
  sources,
  onChange,
}: {
  selection: BatchSelection;
  batch: Batch;
  sources: AddableRecipe[];
  onChange: (selection: BatchSelection) => void;
}) {
  const full = selection.items.length >= MAX_BATCH_RECIPES;
  const [recentRecipes, recordRecipePick] = useRecentRecipes();

  /** The sources the batch already weighs, which the picker tags "in batch" */
  const inBatch = new Set(
    sources
      .filter((source) => selection.items.some((item) => sourceHoldsRecipe(source, item.recipe)))
      .map((source) => source.id),
  );

  const addRecipeToSelection = (sourceId: string) => {
    const source = sources.find((s) => s.id === sourceId);
    if (full || source === undefined) return;
    recordRecipePick(sourceId);
    const color = colorForPosition(selection.items.length);
    onChange({ ...selection, items: [...selection.items, { color, recipe: source.versions[0] }] });
  };

  const removeAt = (index: number) => {
    onChange({ ...selection, items: selection.items.filter((_, i) => i !== index) });
  };

  const versionAt = (index: number, entry: RecipeSnapshot) => {
    onChange({
      ...selection,
      items: selection.items.map((item, i) => (i === index ? { ...item, recipe: entry } : item)),
    });
  };

  const colorAt = (index: number, color: CategoryColor) => {
    recordColorPick(index, color);
    onChange({
      ...selection,
      items: selection.items.map((item, i) => (i === index ? { ...item, color } : item)),
    });
  };

  return (
    <div className="flex flex-col gap-3" data-testid="batch-builder">
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-40 flex-1 flex-col gap-1">
          <span className="text-secondary text-xs font-medium tracking-wide uppercase">Title</span>
          <input
            type="text"
            value={selection.title ?? ""}
            onChange={(e) => onChange({ ...selection, title: e.target.value })}
            placeholder="Test batch"
            className="boxed-input px-1 py-0.5 text-sm"
            data-testid="batch-title"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-secondary text-xs font-medium tracking-wide uppercase">Date</span>
          <input
            type="date"
            value={selection.date}
            onChange={(e) => onChange({ ...selection, date: e.target.value })}
            className="boxed-input px-1 py-0.5 text-sm"
            data-testid="batch-date"
          />
        </label>
      </div>

      <div className="flex flex-col gap-1">
        <span className="text-secondary text-xs font-medium tracking-wide uppercase">Recipes</span>
        {batch.recipes.length > 0 && (
          <ul className="flex flex-col">
            {batch.recipes.map((recipe, index) => (
              <BuilderRow
                key={`${String(index)}:${recipe.name}`}
                name={recipe.name}
                version={displayVersion(recipe.version)}
                versionChoice={findVersionChoice(sources, recipe)}
                total={recipe.rows.reduce((sum, [, quantity]) => sum + quantity, 0)}
                index={index}
                color={batchRecipeColor(recipe, index)}
                onPickColor={(color) => colorAt(index, color)}
                onPickVersion={(entry) => versionAt(index, entry)}
                onRemove={() => removeAt(index)}
              />
            ))}
          </ul>
        )}
        {/* Add recipe: a search picker like the recipe editor's Add ingredient, centered below */}
        <Popover className="flex">
          <PopoverButton
            className={ADD_RECIPE_BUTTON_CLASS}
            disabled={full || sources.length === 0}
            title={
              full
                ? `The batch holds ${String(MAX_BATCH_RECIPES)} recipes, the most it can`
                : sources.length === 0
                  ? "Build a recipe in the calculator or save one first"
                  : "Search for a recipe to add"
            }
            data-testid="batch-add-recipe"
          >
            <Plus size={BATCH_ADD_RECIPE_ICON_SIZE} className="shrink-0" aria-hidden />
            <span className="truncate">
              {full
                ? `Batch is full (${String(MAX_BATCH_RECIPES)} recipes)`
                : sources.length === 0
                  ? "No recipes available — build one in the calculator first"
                  : "Add recipe"}
            </span>
          </PopoverButton>
          <PopupPanel
            anchor={{ to: "bottom", gap: 6, padding: 8 }}
            className={`${ADD_RECIPE_POPUP_CLASS} ${RECIPE_PICKER_POPUP_W}`}
          >
            {({ close }) => (
              <RecipePicker
                recipes={sources}
                recent={recentRecipes}
                inBatch={inBatch}
                onPick={(id) => {
                  addRecipeToSelection(id);
                  close();
                }}
              />
            )}
          </PopupPanel>
        </Popover>
      </div>

      <div className="flex flex-col gap-1">
        <span className="text-secondary mb-1 text-xs font-medium tracking-wide uppercase">
          Notes
        </span>
        <MarkdownField
          value={selection.notes ?? ""}
          onChange={(notes) => onChange({ ...selection, notes })}
          ariaLabel="Notes"
          placeholder="Procedure notes — ageing, churn temperature, observations…"
          boxClassName="min-h-20 max-h-60 overflow-y-auto"
          testId="batch-notes"
          persistKey={STORAGE_KEYS.makeRecipeNotes}
        />
      </div>
    </div>
  );
}
