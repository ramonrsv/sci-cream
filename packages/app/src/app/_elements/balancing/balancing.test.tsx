import "@testing-library/jest-dom/vitest";

import { useState, type ComponentProps, type Dispatch, type SetStateAction } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, act } from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import {
  BalancingRow,
  BalancingView as BalancingViewBase,
  type TargetsMap,
} from "@/app/_elements/balancing/balancing";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import { usePersistedState } from "@/lib/hooks/use-persisted-state";
import { KeyFilter } from "@/app/_elements/selects/key-filter-select";
import { makeEmptyRecipe, makeLightRecipe } from "@/lib/recipe/recipe";
import { BALANCING_DEFAULT_PROPERTIES } from "@/lib/sci-cream/balancing";
import { Color } from "@/lib/styles/colors";

import {
  Bridge as WasmBridge,
  Priority,
  Severity,
  type LightRecipe,
  type BalanceTargets,
  type BalanceLocks,
  PropKey,
  getMixProperty,
  getMixScopePropKeys,
  prop_key_as_med_str,
} from "@workspace/sci-cream";

import { makeMockRecipe, makeMockRecipeContext } from "@/__tests__/unit/util";
import { selectOption, getSelectedOptionLabel } from "@/__tests__/unit/select";
import { RecipeID } from "@/__tests__/assets";
import { WASM_BRIDGE } from "@/__tests__/util";
import { roundToCompositionValueFormat } from "@/lib/comp-value-format";
import { DeltaToggle } from "../selects/delta-toggle-select";

type BalancingViewProps = ComponentProps<typeof BalancingViewBase>;

/**
 * {@link BalancingViewBase} with the state the calculator page owns for it, unless passed:
 * the targets, persisted under their storage key, and auto-balance, off.
 */
function BalancingView(
  props: Omit<BalancingViewProps, "targetsState" | "autoBalanceState"> &
    Partial<Pick<BalancingViewProps, "targetsState" | "autoBalanceState">>,
) {
  const targetsState = usePersistedState<TargetsMap>(STORAGE_KEYS.balancingTargets, {});
  const autoBalanceState = useState(false);
  return (
    <BalancingViewBase targetsState={targetsState} autoBalanceState={autoBalanceState} {...props} />
  );
}

const MSNF = PropKey.MSNF;
const TOTAL_SOLIDS = PropKey.TotalSolids;
const SERVING_TEMP = PropKey.ServingTemp;
const TOTAL_FATS = PropKey.TotalFats; // default key, active in the main test recipe
const NUT_SNF = PropKey.NutSNF; // default key, inactive (no nuts in the recipe)
const EMULS_PER_FAT = PropKey.EmulsifiersPerFat; // default ratio key

/** Open the panel's settings and pick `filter` for which properties it shows */
async function chooseKeyFilter(filter: KeyFilter) {
  const user = userEvent.setup();
  await user.click(screen.getByTestId("panel-settings-button"));
  await selectOption(document.body, "#key-filter-select", filter);
}

/** The property of each row, in order */
function rowKeys(): string[] {
  return screen
    .getAllByTestId(/^balancing-row-[A-Za-z]+$/)
    .map((row) => row.getAttribute("data-testid")!.replace("balancing-row-", ""));
}

/** The main recipe's value for `propKey`, rounded as its row shows it */
function mainValue(propKey: PropKey): number {
  const main = makeMockRecipe(RecipeID.Main);
  return roundToCompositionValueFormat(getMixProperty(main.mixProperties, propKey))!;
}

/** Render one {@link BalancingRow} for MSNF on the main recipe, with `props` over the defaults */
function renderRow(props: Partial<Parameters<typeof BalancingRow>[0]> = {}) {
  const handlers = { onTargetChange: vi.fn(), onPriorityChange: vi.fn(), onRemove: vi.fn() };
  render(
    <div style={{ display: "grid" }}>
      <BalancingRow
        propKey={MSNF}
        main={makeMockRecipe(RecipeID.Main)}
        deltaToggle={DeltaToggle.Relative}
        target={undefined}
        {...handlers}
        {...props}
      />
    </div>,
  );
  return handlers;
}

describe("BalancingRow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it("shows the property's name, its value now, and no target", () => {
    renderRow();
    const row = screen.getByTestId(`balancing-row-${MSNF}`);
    expect(row).toHaveTextContent(prop_key_as_med_str(MSNF));
    expect(screen.getByTestId(`balancing-row-${MSNF}-value`).textContent).not.toBe("");
    const offBy = screen.getByTestId(`balancing-row-${MSNF}-target-delta`);
    expect(offBy).toHaveTextContent("No target");
    // Words, not a figure: the UI font, which fits the column, not the wider monospaced one
    expect(offBy).not.toHaveClass("comp-val");
    expect(row).toHaveAttribute("data-status", "");
    expect(screen.queryByTestId(`balancing-row-${MSNF}-bar-fill`)).not.toBeInTheDocument();
  });

  it("offers no clear button without a target", () => {
    renderRow();
    expect(screen.queryByTestId(`balancing-row-${MSNF}-clear-target`)).not.toBeInTheDocument();
  });

  it("clears the target from the button inside the target box", () => {
    const { onTargetChange } = renderRow({ target: 10 });
    const clear = screen.getByRole("button", { name: `Clear ${prop_key_as_med_str(MSNF)} target` });
    fireEvent.click(clear);
    expect(onTargetChange).toHaveBeenCalledWith(undefined);
  });

  it("marks a target the value matches as shown as met, with a check and a green row", () => {
    renderRow({ target: mainValue(MSNF) });
    const row = screen.getByTestId(`balancing-row-${MSNF}`);
    expect(row).toHaveAttribute("data-status", Color.GraphGreen);
    expect(row.style.backgroundColor).not.toBe("");
    expect(screen.getByTestId(`balancing-row-${MSNF}-target-met`)).toBeInTheDocument();
    expect(screen.queryByTestId(`balancing-row-${MSNF}-bar-fill`)).not.toBeInTheDocument();
    expect(screen.getByTestId(`balancing-row-${MSNF}-target-delta`)).toHaveTextContent("Met");
  });

  it("shows how far off a target within 5% is, in green, with no check or tint", () => {
    renderRow({ target: mainValue(MSNF) / 0.98 });
    const row = screen.getByTestId(`balancing-row-${MSNF}`);
    expect(row).toHaveAttribute("data-status", Color.GraphGreen);
    expect(row.style.backgroundColor).toBe("");
    expect(screen.queryByTestId(`balancing-row-${MSNF}-target-met`)).not.toBeInTheDocument();
    expect(screen.getByTestId(`balancing-row-${MSNF}-bar-fill`)).toBeInTheDocument();
    const delta = screen.getByTestId(`balancing-row-${MSNF}-target-delta`);
    expect(delta).toHaveTextContent("\u22122%");
    expect(delta.style.color).not.toBe("");
  });

  it("grades a value under its target, and runs the bar left of the target", () => {
    renderRow({ target: mainValue(MSNF) / 0.88 });
    const row = screen.getByTestId(`balancing-row-${MSNF}`);
    expect(row).toHaveAttribute("data-status", Color.GraphOrange);
    expect(row.style.backgroundColor).toBe("");
    const fill = screen.getByTestId(`balancing-row-${MSNF}-bar-fill`);
    expect(parseFloat(fill.style.left)).toBeLessThan(50);
    expect(screen.getByTestId(`balancing-row-${MSNF}-target-delta`)).toHaveTextContent("\u221212%");
  });

  it("runs the bar right of the target for a value over it, signed plus", () => {
    renderRow({ target: mainValue(MSNF) / 1.3 });
    expect(screen.getByTestId(`balancing-row-${MSNF}`)).toHaveAttribute(
      "data-status",
      Color.GraphRedDull,
    );
    expect(parseFloat(screen.getByTestId(`balancing-row-${MSNF}-bar-fill`).style.left)).toBe(50);
    expect(screen.getByTestId(`balancing-row-${MSNF}-target-delta`)).toHaveTextContent("+30%");
  });

  it("shows how far off in the value's units when off by is absolute", () => {
    const value = mainValue(MSNF);
    renderRow({ target: value + 2, deltaToggle: DeltaToggle.Absolute });
    expect(screen.getByTestId(`balancing-row-${MSNF}-target-delta`)).toHaveTextContent(
      /^\u22122(\.0+)?$/,
    );
  });

  const shownOffBy = (toggle: DeltaToggle, ratios: number[]) =>
    ratios.map((ratio) => {
      cleanup();
      renderRow({ target: mainValue(MSNF) / ratio, deltaToggle: toggle });
      return screen.getByTestId(`balancing-row-${MSNF}-target-delta`).textContent;
    });

  it("keeps the off by figures one width, decimal point aligned, when absolute", () => {
    const shown = shownOffBy(DeltaToggle.Absolute, [0.88, 0.92, 1.3, 2.5]);
    // Where the decimal point is, or where it would be after the last whole digit
    const point = (text: string) => text.search(/\d(?=[.%\s]|$)/) + 1;
    expect(new Set(shown.map((text) => text.length)).size).toBe(1);
    expect(new Set(shown.map(point)).size).toBe(1);
  });

  it("centers Met on the figures' decimal point when absolute, and plain when relative", () => {
    const [met, figure] = shownOffBy(DeltaToggle.Absolute, [1, 0.88]);
    expect(met?.trim()).toBe("Met");
    expect(met?.length).toBe(figure?.length);
    expect(met?.indexOf("e")).toBe(figure?.indexOf("."));
    expect(shownOffBy(DeltaToggle.Relative, [1])).toEqual(["Met"]);
  });

  it("shows the off by percents plain, unpadded, when relative", () => {
    expect(shownOffBy(DeltaToggle.Relative, [0.88, 0.92, 0.975, 2.5])).toEqual([
      "\u221212%",
      "\u22128%",
      "\u22122.5%",
      "+150%",
    ]);
  });

  it("fills the target box like the editor's grams, with its arrows only once focused", () => {
    renderRow({ target: 9 });
    const input = screen.getByTestId<HTMLInputElement>(`balancing-row-${MSNF}-target`);
    expect(input).toHaveClass("filled-input", "spin-on-focus");
    expect(input).not.toHaveClass("boxed-input");
  });

  it("asks a phone for a decimal keypad on a target, keeping a number field", () => {
    renderRow({ target: 9 });
    const input = screen.getByTestId<HTMLInputElement>(`balancing-row-${MSNF}-target`);
    expect(input.type).toBe("number");
    expect(input.inputMode).toBe("decimal");
  });

  it.each([PropKey.FPD, PropKey.DrawTemp, PropKey.ServingTemp])(
    "keeps the full keyboard for the %s target, which is negative",
    (propKey) => {
      renderRow({ propKey, target: -11 });
      const input = screen.getByTestId<HTMLInputElement>(`balancing-row-${propKey}-target`);
      expect(input.type).toBe("number");
      expect(input.inputMode).toBe("");
    },
  );

  it("calls onTargetChange with a typed target, and with undefined when it's emptied", () => {
    const { onTargetChange } = renderRow({ target: 9 });
    const input = screen.getByTestId(`balancing-row-${MSNF}-target`);
    fireEvent.change(input, { target: { value: "9.5" } });
    expect(onTargetChange).toHaveBeenLastCalledWith(9.5);
    fireEvent.change(input, { target: { value: "" } });
    expect(onTargetChange).toHaveBeenLastCalledWith(undefined);
  });

  it("fills the target from a reference's value, rounded as shown", () => {
    const ref = makeMockRecipe(RecipeID.RefA);
    const { onTargetChange } = renderRow({ refs: [ref] });
    const button = screen.getByTestId(`balancing-row-${MSNF}-fill-${ref.id}`);
    expect(button).toHaveAccessibleName(
      `Use ${ref.id} value as ${prop_key_as_med_str(MSNF)} target`,
    );
    fireEvent.click(button);
    const refValue = roundToCompositionValueFormat(getMixProperty(ref.mixProperties, MSNF));
    expect(onTargetChange).toHaveBeenCalledWith(refValue);
  });

  it("cycles the balancing priority from its marker", () => {
    const { onPriorityChange } = renderRow({ priority: Priority.Critical });
    const button = screen.getByTestId(`balancing-row-${MSNF}-priority`);
    expect(button).toHaveAttribute("data-priority", Priority.Critical);
    fireEvent.click(button);
    expect(onPriorityChange).toHaveBeenCalledWith(Priority.Low);
  });

  it("shows the remove button only when removable, and calls onRemove", () => {
    const { onRemove } = renderRow();
    fireEvent.click(screen.getByTestId(`balancing-row-${MSNF}-remove`));
    expect(onRemove).toHaveBeenCalledTimes(1);
    cleanup();
    renderRow({ removable: false });
    expect(screen.queryByTestId(`balancing-row-${MSNF}-remove`)).not.toBeInTheDocument();
  });

  it("marks an issue on the row, by its severity", () => {
    renderRow({ issue: { severity: Severity.Error, titles: ["Too low"] } });
    const issue = screen.getByTestId(`balancing-row-${MSNF}-issue`);
    expect(issue).toHaveAttribute("data-severity", Severity.Error);
    expect(issue).toHaveAttribute("title", "Too low");
  });
});

describe("BalancingView header and summary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it("is titled Balancing, with its settings behind the gear", () => {
    render(<BalancingView main={makeMockRecipe(RecipeID.Main)} />);
    expect(screen.getByTestId("panel-title")).toHaveTextContent("Balancing");
    expect(screen.queryByRole("button", { name: "Delta mode" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId("panel-settings-button"));
    expect(screen.getByTestId("panel-settings-panel")).toHaveTextContent("Properties");
    expect(screen.getByTestId("panel-settings-panel")).toHaveTextContent("Off by");
    expect(screen.queryByTestId("panel-settings-changed")).not.toBeInTheDocument();
  });

  it("marks the gear changed once off by reads in units", async () => {
    render(<BalancingView main={makeMockRecipe(RecipeID.Main)} />);
    const user = userEvent.setup();
    await user.click(screen.getByTestId("panel-settings-button"));
    await selectOption(document.body, "#delta-toggle-select", "Abs");
    expect(screen.getByTestId("panel-settings-changed")).toBeInTheDocument();
  });

  it("shows a quiet no-targets strip without a target, and the legend under the rows", () => {
    render(<BalancingView main={makeMockRecipe(RecipeID.Main)} />);
    expect(screen.queryByTestId("balancing-banner")).not.toBeInTheDocument();
    expect(screen.queryByTestId("balancing-summary")).not.toBeInTheDocument();
    expect(screen.getByTestId("balancing-summary-empty")).toHaveTextContent("No targets set");
    const legend = screen.getByTestId("balancing-legend");
    expect(legend).toHaveTextContent("Met, as shown");
    expect(legend).toHaveTextContent("Good, within 5%");
  });

  it("shows a green Balanced banner when every target is within 5%", () => {
    const targets = { [MSNF]: mainValue(MSNF), [TOTAL_SOLIDS]: mainValue(TOTAL_SOLIDS) * 0.99 };
    render(
      <BalancingView main={makeMockRecipe(RecipeID.Main)} targetsState={[targets, vi.fn()]} />,
    );
    const banner = screen.getByRole("status");
    expect(banner).toHaveAttribute("data-testid", "balancing-banner");
    expect(banner).toHaveTextContent("Balanced");
    expect(banner).toHaveTextContent("All 2 targets are within 5%.");
    expect(screen.queryByTestId("balancing-summary")).not.toBeInTheDocument();
  });

  it("counts the targets within 5%, and the rest by status, while any is further off", () => {
    const targets = { [MSNF]: mainValue(MSNF), [TOTAL_SOLIDS]: mainValue(TOTAL_SOLIDS) * 2 };
    render(
      <BalancingView main={makeMockRecipe(RecipeID.Main)} targetsState={[targets, vi.fn()]} />,
    );
    expect(screen.queryByTestId("balancing-banner")).not.toBeInTheDocument();
    const summary = screen.getByTestId("balancing-summary");
    expect(summary).toHaveTextContent("1 of 2 within 5%");
    expect(summary).toHaveTextContent("1 far off");
    const segments = Array.from(summary.querySelectorAll("[data-status]"));
    expect(segments.map((s) => s.getAttribute("data-status"))).toEqual([
      Color.GraphGreen,
      Color.GraphRedDull,
    ]);
  });

  it("leaves a target for an unwatched property out of the count", () => {
    const targets = { [MSNF]: mainValue(MSNF), [NUT_SNF]: 5 };
    render(
      <BalancingView main={makeMockRecipe(RecipeID.Main)} targetsState={[targets, vi.fn()]} />,
    );
    expect(screen.getByTestId("balancing-banner")).toHaveTextContent("The target is within 5%.");
  });
});

describe("BalancingView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it("renders the default selected properties as cards", () => {
    const main = makeMockRecipe(RecipeID.Main);
    render(<BalancingView main={main} />);
    // Default selection = properties with a defined acceptable range
    expect(screen.getByTestId(`balancing-row-${String(MSNF)}`)).toBeInTheDocument();
    expect(screen.getByTestId(`balancing-row-${String(TOTAL_SOLIDS)}`)).toBeInTheDocument();
    expect(screen.getByTestId(`balancing-row-${String(SERVING_TEMP)}`)).toBeInTheDocument();
  });

  it("Auto filter hides default keys that are inactive in the recipe", () => {
    const main = makeMockRecipe(RecipeID.Main);
    render(<BalancingView main={main} />);
    expect(screen.getByTestId(`balancing-row-${String(TOTAL_FATS)}`)).toBeInTheDocument();

    // NutSNF is a default key but inactive (no nuts in the recipe), so it is filtered out by Auto
    expect(screen.queryByTestId(`balancing-row-${String(NUT_SNF)}`)).not.toBeInTheDocument();
  });

  it("lists default keys in their order on Auto, in the property order on Custom", async () => {
    render(<BalancingView main={makeMockRecipe(RecipeID.Main)} />);
    const shown = rowKeys();
    expect(shown.slice(0, 4)).toEqual([TOTAL_FATS, MSNF, TOTAL_SOLIDS, PropKey.POD]);
    expect(shown).toEqual([...BALANCING_DEFAULT_PROPERTIES].filter((key) => shown.includes(key)));

    await chooseKeyFilter(KeyFilter.Custom);
    expect(rowKeys()).toEqual(
      getMixScopePropKeys().filter((key) => BALANCING_DEFAULT_PROPERTIES.has(key)),
    );
  });

  it("Auto filter ignores empty unfiltered ref slots", () => {
    // Empty ref slots reach the view unfiltered; their zero/NaN values must not activate keys.
    render(
      <BalancingView main={makeEmptyRecipe(0)} refs={[makeEmptyRecipe(1), makeEmptyRecipe(2)]} />,
    );
    expect(screen.queryByTestId(`balancing-row-${String(EMULS_PER_FAT)}`)).not.toBeInTheDocument();
    expect(screen.queryByTestId(`balancing-row-${String(TOTAL_FATS)}`)).not.toBeInTheDocument();

    // Unconditional keys still render so the panel is never blank.
    expect(screen.getByTestId(`balancing-row-${String(TOTAL_SOLIDS)}`)).toBeInTheDocument();
  });

  it("hydrates the selection from localStorage on mount", async () => {
    const persistKey = "test-balancing-view";
    localStorage.setItem(`${persistKey}:selected`, JSON.stringify([TOTAL_FATS]));
    const main = makeMockRecipe(RecipeID.Main);
    render(<BalancingView main={main} persistKey={persistKey} />);
    await act(async () => {});

    // Default filter is Auto (ignores selection); switch to Custom to observe the hydrated set
    await chooseKeyFilter(KeyFilter.Custom);

    expect(screen.getByTestId(`balancing-row-${String(TOTAL_FATS)}`)).toBeInTheDocument();
    expect(screen.queryByTestId(`balancing-row-${String(MSNF)}`)).not.toBeInTheDocument();
  });

  it("hydrates target values from localStorage on mount", () => {
    localStorage.setItem(STORAGE_KEYS.balancingTargets, JSON.stringify({ [MSNF]: 9.5 }));
    const main = makeMockRecipe(RecipeID.Main);
    render(<BalancingView main={main} />);
    const input = screen.getByTestId<HTMLInputElement>(`balancing-row-${String(MSNF)}-target`);
    expect(input.value).toBe("9.5");
  });

  it("persists the selection to localStorage after removal (Custom filter)", async () => {
    const persistKey = "test-balancing-view";
    const main = makeMockRecipe(RecipeID.Main);
    render(<BalancingView main={main} persistKey={persistKey} />);
    // Removal only applies under the Custom filter, where the remove button is shown.
    await chooseKeyFilter(KeyFilter.Custom);
    fireEvent.click(screen.getByTestId(`balancing-row-${String(MSNF)}-remove`));
    await act(async () => {});
    const stored = JSON.parse(localStorage.getItem(`${persistKey}:selected`) ?? "[]") as string[];
    expect(stored).not.toContain(MSNF);
    expect(stored).toContain(TOTAL_SOLIDS);
  });

  it("persists target value changes to localStorage", () => {
    const main = makeMockRecipe(RecipeID.Main);
    render(<BalancingView main={main} />);
    const input = screen.getByTestId<HTMLInputElement>(`balancing-row-${String(MSNF)}-target`);
    fireEvent.change(input, { target: { value: "9.5" } });
    const stored = JSON.parse(
      localStorage.getItem(STORAGE_KEYS.balancingTargets) ?? "{}",
    ) as Record<string, number>;
    expect(stored[MSNF]).toBe(9.5);
  });

  it("renders caller-owned targets when targetsState is provided", () => {
    const main = makeMockRecipe(RecipeID.Main);
    render(<BalancingView main={main} targetsState={[{ [MSNF]: 7.5 }, vi.fn()]} />);
    const input = screen.getByTestId<HTMLInputElement>(`balancing-row-${String(MSNF)}-target`);
    expect(input.value).toBe("7.5");
  });

  it("routes target edits through the caller-owned setter, not localStorage", () => {
    const main = makeMockRecipe(RecipeID.Main);
    const setTargets = vi.fn();
    render(<BalancingView main={main} targetsState={[{}, setTargets]} />);
    const input = screen.getByTestId<HTMLInputElement>(`balancing-row-${String(MSNF)}-target`);
    fireEvent.change(input, { target: { value: "9.5" } });

    expect(setTargets).toHaveBeenCalledTimes(1);
    // The setter receives a functional updater; apply it to observe the new entry.
    const updater = setTargets.mock.calls[0][0] as (prev: TargetsMap) => TargetsMap;
    expect(updater({})).toEqual({ [MSNF]: 9.5 });
    expect(localStorage.getItem(STORAGE_KEYS.balancingTargets)).toBeNull();
  });

  it("does not hydrate stored targets when targetsState is caller-owned", () => {
    localStorage.setItem(STORAGE_KEYS.balancingTargets, JSON.stringify({ [MSNF]: 9.5 }));
    const main = makeMockRecipe(RecipeID.Main);
    render(<BalancingView main={main} targetsState={[{}, vi.fn()]} />);
    const input = screen.getByTestId<HTMLInputElement>(`balancing-row-${String(MSNF)}-target`);
    expect(input.value).toBe("");
  });

  it("hydrates priorities from localStorage on mount", () => {
    localStorage.setItem(
      STORAGE_KEYS.balancingPriorities,
      JSON.stringify({ [MSNF]: Priority.High }),
    );
    const main = makeMockRecipe(RecipeID.Main);
    render(<BalancingView main={main} />);
    const button = screen.getByTestId(`balancing-row-${String(MSNF)}-priority`);
    expect(button).toHaveAttribute("data-priority", Priority.High);
  });

  it("persists priority changes to localStorage when the cycle button is clicked", () => {
    const main = makeMockRecipe(RecipeID.Main);
    render(<BalancingView main={main} />);
    // Default is Normal; one click cycles to High.
    fireEvent.click(screen.getByTestId(`balancing-row-${String(MSNF)}-priority`));
    const stored = JSON.parse(
      localStorage.getItem(STORAGE_KEYS.balancingPriorities) ?? "{}",
    ) as Record<string, unknown>;
    expect(stored[MSNF]).toBe(Priority.High);
  });

  it("drops the priority entry when cycled back to Normal, keeping the map sparse", () => {
    localStorage.setItem(
      STORAGE_KEYS.balancingPriorities,
      JSON.stringify({ [MSNF]: Priority.Low }),
    );
    const main = makeMockRecipe(RecipeID.Main);
    render(<BalancingView main={main} />);
    // Hydrated as Low; one click advances to Normal, which drops the entry.
    fireEvent.click(screen.getByTestId(`balancing-row-${String(MSNF)}-priority`));
    const stored = JSON.parse(
      localStorage.getItem(STORAGE_KEYS.balancingPriorities) ?? "{}",
    ) as Record<string, unknown>;
    expect(MSNF in stored).toBe(false);
  });

  it("drops a removed key's priority entry from localStorage (Custom filter)", async () => {
    localStorage.setItem(
      STORAGE_KEYS.balancingPriorities,
      JSON.stringify({ [MSNF]: Priority.High }),
    );
    const main = makeMockRecipe(RecipeID.Main);
    render(<BalancingView main={main} />);
    await chooseKeyFilter(KeyFilter.Custom);
    fireEvent.click(screen.getByTestId(`balancing-row-${String(MSNF)}-remove`));
    const stored = JSON.parse(
      localStorage.getItem(STORAGE_KEYS.balancingPriorities) ?? "{}",
    ) as Record<string, unknown>;
    expect(MSNF in stored).toBe(false);
  });

  it("hides remove buttons under the Auto filter and shows them under Custom", async () => {
    const main = makeMockRecipe(RecipeID.Main);
    render(<BalancingView main={main} />);
    // Default filter is Auto: removal is a no-op there, so no remove buttons are rendered.
    expect(screen.queryByTestId(`balancing-row-${String(MSNF)}-remove`)).not.toBeInTheDocument();

    await chooseKeyFilter(KeyFilter.Custom);
    expect(screen.getByTestId(`balancing-row-${String(MSNF)}-remove`)).toBeInTheDocument();
  });

  it("passes the active reference recipes to each card", () => {
    const ctx = makeMockRecipeContext([RecipeID.Main, RecipeID.RefB]);
    render(<BalancingView main={ctx.recipes[0]} refs={[ctx.recipes[2]]} />);
    expect(screen.getByTestId(`balancing-row-${String(MSNF)}-ref-Ref B`)).toBeInTheDocument();
    expect(screen.queryByTestId(`balancing-row-${String(MSNF)}-ref-Ref A`)).not.toBeInTheDocument();
  });

  // ---- Select persistence -----------------------------------------------------------------

  describe("Select persistence", () => {
    const FILTER_KEY = `${STORAGE_KEYS.balancingPanelView}:filter`;

    it("writes the KeyFilter leaf key when the select changes", async () => {
      const recipeCtx = makeMockRecipeContext([]);
      render(
        <BalancingView main={recipeCtx.recipes[0]} persistKey={STORAGE_KEYS.balancingPanelView} />,
      );
      await act(async () => {});

      await chooseKeyFilter(KeyFilter.Custom);
      await act(async () => {});

      expect(localStorage.getItem(FILTER_KEY)).toBe(JSON.stringify(KeyFilter.Custom));
    });

    it("restores the KeyFilter value on remount", async () => {
      localStorage.setItem(FILTER_KEY, JSON.stringify(KeyFilter.Custom));
      const recipeCtx = makeMockRecipeContext([]);
      render(
        <BalancingView main={recipeCtx.recipes[0]} persistKey={STORAGE_KEYS.balancingPanelView} />,
      );
      await act(async () => {});

      fireEvent.click(screen.getByTestId("panel-settings-button"));
      expect(getSelectedOptionLabel(document.body, "#key-filter-select")).toBe(KeyFilter.Custom);
    });
  });
});

describe("BalancingView Balance", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it("does not render the Balance button when wiring props are absent", () => {
    const main = makeMockRecipe(RecipeID.Main);
    render(<BalancingView main={main} />);
    expect(screen.queryByTestId("balancing-balance-button")).not.toBeInTheDocument();
  });

  it("renders the Balance button when both wasmBridge and onApplyBalancedMain are provided", () => {
    const main = makeMockRecipe(RecipeID.Main);
    render(<BalancingView main={main} wasmBridge={WASM_BRIDGE} onApplyBalancedMain={vi.fn()} />);
    expect(screen.getByTestId("balancing-balance-button")).toBeInTheDocument();
  });

  it("Balance is disabled when no CompKey targets are set", () => {
    const main = makeMockRecipe(RecipeID.Main);
    render(<BalancingView main={main} wasmBridge={WASM_BRIDGE} onApplyBalancedMain={vi.fn()} />);
    expect(screen.getByTestId("balancing-balance-button")).toBeDisabled();
  });

  it("Balance is enabled when at least one CompKey target is set on a non-empty main", () => {
    localStorage.setItem(STORAGE_KEYS.balancingTargets, JSON.stringify({ [MSNF]: 10 }));
    const main = makeMockRecipe(RecipeID.Main);
    render(<BalancingView main={main} wasmBridge={WASM_BRIDGE} onApplyBalancedMain={vi.fn()} />);
    expect(screen.getByTestId("balancing-balance-button")).not.toBeDisabled();
  });

  it("Balance ignores targets for unwatched keys (filtered out of view)", () => {
    // Energy is a CompKey but not in BALANCING_DEFAULT_PROPERTIES, so the Auto filter hides it; a
    // target on it from a prior session must not enable Balance, since the user can't see the
    // card and would be surprised by silent inclusion in the balance call.
    const ENERGY = PropKey.Energy;
    localStorage.setItem(STORAGE_KEYS.balancingTargets, JSON.stringify({ [ENERGY]: 200 }));
    const main = makeMockRecipe(RecipeID.Main);
    render(<BalancingView main={main} wasmBridge={WASM_BRIDGE} onApplyBalancedMain={vi.fn()} />);
    expect(screen.queryByTestId(`balancing-row-${String(ENERGY)}`)).not.toBeInTheDocument();
    expect(screen.getByTestId("balancing-balance-button")).toBeDisabled();
  });

  it("Balance is disabled when the main recipe is empty", () => {
    localStorage.setItem(STORAGE_KEYS.balancingTargets, JSON.stringify({ [MSNF]: 10 }));
    const emptyMain = makeEmptyRecipe(0);
    render(
      <BalancingView main={emptyMain} wasmBridge={WASM_BRIDGE} onApplyBalancedMain={vi.fn()} />,
    );
    expect(screen.getByTestId("balancing-balance-button")).toBeDisabled();
  });

  it("clicking Balance invokes onApplyBalancedMain with a same-length LightRecipe", () => {
    localStorage.setItem(
      STORAGE_KEYS.balancingTargets,
      JSON.stringify({
        [TOTAL_FATS]: 14,
        [MSNF]: 10,
        [PropKey.TotalSugars]: 17,
        [TOTAL_SOLIDS]: 41,
      }),
    );
    const main = makeMockRecipe(RecipeID.Main);
    const onApply = vi.fn();
    render(<BalancingView main={main} wasmBridge={WASM_BRIDGE} onApplyBalancedMain={onApply} />);
    fireEvent.click(screen.getByTestId("balancing-balance-button"));
    expect(onApply).toHaveBeenCalledTimes(1);
    const arg = onApply.mock.calls[0][0] as LightRecipe;
    expect(Array.isArray(arg)).toBe(true);
    expect(arg.length).toBe(main.ingredientRows.filter((r) => r.quantity !== undefined).length);
    for (const [name, grams] of arg) {
      expect(typeof name).toBe("string");
      expect(typeof grams).toBe("number");
      expect(grams).toBeGreaterThanOrEqual(0);
    }
  });

  it("attaches only non-Normal priorities to the targets forwarded to balance_recipe", () => {
    localStorage.setItem(
      STORAGE_KEYS.balancingTargets,
      JSON.stringify({ [MSNF]: 10, [TOTAL_SOLIDS]: 41 }),
    );
    // MSNF is raised to Critical; TOTAL_SOLIDS stays Normal (default) → carries no priority.
    localStorage.setItem(
      STORAGE_KEYS.balancingPriorities,
      JSON.stringify({ [MSNF]: Priority.Critical }),
    );
    const main = makeMockRecipe(RecipeID.Main);
    const balanceSpy = vi.fn<(recipe: unknown, targets: BalanceTargets) => LightRecipe>(() => []);
    const spyBridge = {
      has_ingredient: () => true,
      balance_recipe: balanceSpy,
      validate_recipe_targets: () => ({ issues: [] }),
    } as unknown as WasmBridge;

    render(<BalancingView main={main} wasmBridge={spyBridge} onApplyBalancedMain={vi.fn()} />);
    fireEvent.click(screen.getByTestId("balancing-balance-button"));

    expect(balanceSpy).toHaveBeenCalledTimes(1);
    const targets = balanceSpy.mock.calls[0][1];
    // MSNF carries its Critical priority inline; TOTAL_SOLIDS is a plain 2-tuple (no priority).
    expect(targets).toContainEqual([String(MSNF), 10, Priority.Critical]);
    expect(targets).toContainEqual([String(TOTAL_SOLIDS), 41]);
  });

  it("forwards a locked row to balance_recipe as [lightIndex, { Fraction }] of the batch", () => {
    localStorage.setItem(
      STORAGE_KEYS.balancingTargets,
      JSON.stringify({ [MSNF]: 10, [TOTAL_SOLIDS]: 41 }),
    );
    const main = makeMockRecipe(RecipeID.Main);
    // Lock the second ingredient (Whipping Cream, 215 g); every mock row is eligible, so its
    // light-recipe index matches its row index.
    main.ingredientRows[1].locked = true;
    const lockedAmount = main.ingredientRows[1].quantity!;
    const rowsTotal = main.ingredientRows.reduce((sum, row) => sum + (row.quantity ?? 0), 0);

    const balanceSpy = vi.fn<
      (
        recipe: unknown,
        targets: BalanceTargets,
        total: number | undefined,
        locked: BalanceLocks,
      ) => LightRecipe
    >(() => []);
    const spyBridge = {
      has_ingredient: () => true,
      balance_recipe: balanceSpy,
      validate_recipe_targets: () => ({ issues: [] }),
    } as unknown as WasmBridge;

    render(<BalancingView main={main} wasmBridge={spyBridge} onApplyBalancedMain={vi.fn()} />);
    fireEvent.click(screen.getByTestId("balancing-balance-button"));

    expect(balanceSpy).toHaveBeenCalledTimes(1);
    // Without a batch size, the batch is the rows' current total.
    expect(balanceSpy.mock.calls[0][3]).toEqual([[1, { Fraction: lockedAmount / rowsTotal }]]);
  });

  it("surfaces a balance error and does not invoke onApplyBalancedMain when the bridge throws", () => {
    localStorage.setItem(STORAGE_KEYS.balancingTargets, JSON.stringify({ [MSNF]: 10 }));
    const main = makeMockRecipe(RecipeID.Main);
    const onApply = vi.fn();
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const throwingBridge = {
      has_ingredient: () => true,
      balance_recipe: () => {
        throw new Error("infeasible");
      },
      validate_recipe_targets: () => ({ issues: [] }),
    } as unknown as WasmBridge;

    render(<BalancingView main={main} wasmBridge={throwingBridge} onApplyBalancedMain={onApply} />);
    const button = screen.getByTestId("balancing-balance-button");
    fireEvent.click(button);

    expect(onApply).not.toHaveBeenCalled();
    expect(consoleErrorSpy).toHaveBeenCalled();
    expect(button.title).toContain("infeasible");
    // The error border now uses the real `issue-border-error` accent class (backed by theme
    // tokens), unlike the former dead `border-rd-lt`; jsdom can't compute the color, so assert
    // the class is applied alongside the `border` width.
    expect(button.className).toContain("border");
    expect(button.className).toContain("issue-border-error");

    consoleErrorSpy.mockRestore();
  });
});

describe("BalancingView Fill from Ref", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it("renders one fill button per non-empty ref", () => {
    const ctx = makeMockRecipeContext([RecipeID.Main, RecipeID.RefA, RecipeID.RefB]);
    render(<BalancingView main={ctx.recipes[0]} refs={[ctx.recipes[1], ctx.recipes[2]]} />);
    expect(screen.getByTestId("balancing-fill-all-Ref A")).toBeInTheDocument();
    expect(screen.getByTestId("balancing-fill-all-Ref B")).toBeInTheDocument();
  });

  it("does not render a fill button for an empty ref", () => {
    const ctx = makeMockRecipeContext([RecipeID.Main, RecipeID.RefA]);
    const emptyRefB = makeEmptyRecipe(2);
    render(<BalancingView main={ctx.recipes[0]} refs={[ctx.recipes[1], emptyRefB]} />);
    expect(screen.getByTestId("balancing-fill-all-Ref A")).toBeInTheDocument();
    expect(screen.queryByTestId("balancing-fill-all-Ref B")).not.toBeInTheDocument();
  });

  it("populates targets for currently-watched keys from the ref's values when clicked", () => {
    const ctx = makeMockRecipeContext([RecipeID.Main, RecipeID.RefA]);
    render(<BalancingView main={ctx.recipes[0]} refs={[ctx.recipes[1]]} />);

    // Sanity-check: target inputs start empty for default-watched keys
    const msnfInput = screen.getByTestId<HTMLInputElement>(`balancing-row-${String(MSNF)}-target`);
    const solidsInput = screen.getByTestId<HTMLInputElement>(
      `balancing-row-${String(TOTAL_SOLIDS)}-target`,
    );
    expect(msnfInput.value).toBe("");
    expect(solidsInput.value).toBe("");

    fireEvent.click(screen.getByTestId("balancing-fill-all-Ref A"));

    // Both should now hold rounded numbers derived from Ref A's mix properties
    expect(msnfInput.value).not.toBe("");
    expect(solidsInput.value).not.toBe("");
    expect(Number.isFinite(parseFloat(msnfInput.value))).toBe(true);
    expect(Number.isFinite(parseFloat(solidsInput.value))).toBe(true);
  });

  it("overwrites existing targets when clicked", () => {
    localStorage.setItem(STORAGE_KEYS.balancingTargets, JSON.stringify({ [MSNF]: 99 }));
    const ctx = makeMockRecipeContext([RecipeID.Main, RecipeID.RefA]);
    render(<BalancingView main={ctx.recipes[0]} refs={[ctx.recipes[1]]} />);

    const msnfInput = screen.getByTestId<HTMLInputElement>(`balancing-row-${String(MSNF)}-target`);
    expect(msnfInput.value).toBe("99");

    fireEvent.click(screen.getByTestId("balancing-fill-all-Ref A"));
    expect(msnfInput.value).not.toBe("99");
  });

  it("snaps imported values to the target composition value format", () => {
    const ctx = makeMockRecipeContext([RecipeID.Main, RecipeID.RefA]);
    render(<BalancingView main={ctx.recipes[0]} refs={[ctx.recipes[1]]} />);
    fireEvent.click(screen.getByTestId("balancing-fill-all-Ref A"));

    // Fixed-point check: re-snapping a step-snapped value to the same step is a no-op. Stronger
    // than a decimal-place check because it catches half-step misses (e.g. 12.7 under step "0.5"
    // would pass a `toFixed(1)` check but isn't a multiple of 0.5).
    const msnfInput = screen.getByTestId<HTMLInputElement>(`balancing-row-${String(MSNF)}-target`);
    const parsed = parseFloat(msnfInput.value);
    expect(parsed).toBe(roundToCompositionValueFormat(parsed));
  });

  it("persists filled targets to localStorage", () => {
    const ctx = makeMockRecipeContext([RecipeID.Main, RecipeID.RefA]);
    render(<BalancingView main={ctx.recipes[0]} refs={[ctx.recipes[1]]} />);
    fireEvent.click(screen.getByTestId("balancing-fill-all-Ref A"));
    const stored = JSON.parse(
      localStorage.getItem(STORAGE_KEYS.balancingTargets) ?? "{}",
    ) as Record<string, number>;
    expect(typeof stored[MSNF]).toBe("number");
  });
});

describe("BalancingView validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  /** A bridge whose `validate_recipe_targets` returns a fixed report, decoupled from the solver. */
  const makeValidatingBridge = (issues: unknown[]): WasmBridge =>
    ({
      has_ingredient: () => true,
      balance_recipe: () => [],
      validate_recipe_targets: () => ({ issues }),
    }) as unknown as WasmBridge;

  it("disables Balance and marks the card when validation reports an error", () => {
    localStorage.setItem(STORAGE_KEYS.balancingTargets, JSON.stringify({ [TOTAL_FATS]: 10 }));
    const main = makeMockRecipe(RecipeID.Main);
    const bridge = makeValidatingBridge([
      { severity: Severity.Error, keys: [TOTAL_FATS], message: "Fats target -2 is negative" },
    ]);
    render(<BalancingView main={main} wasmBridge={bridge} onApplyBalancedMain={vi.fn()} />);

    expect(screen.getByTestId("balancing-balance-button")).toBeDisabled();
    expect(screen.getByTestId("issues-chip")).toBeInTheDocument();
    expect(screen.getByTestId("issues-chip-toggle")).toHaveAccessibleName(/1 error/);
    const mark = screen.getByTestId(`balancing-row-${String(TOTAL_FATS)}-issue`);
    expect(mark).toHaveAttribute("data-severity", Severity.Error);
  });

  it("keeps Balance enabled and marks the card for a warning-only report", () => {
    localStorage.setItem(STORAGE_KEYS.balancingTargets, JSON.stringify({ [TOTAL_FATS]: 10 }));
    const main = makeMockRecipe(RecipeID.Main);
    const bridge = makeValidatingBridge([
      {
        severity: Severity.Warning,
        keys: [TOTAL_FATS],
        message: "Fats target 99 is outside the reachable range [0, 40]",
      },
    ]);
    render(<BalancingView main={main} wasmBridge={bridge} onApplyBalancedMain={vi.fn()} />);

    expect(screen.getByTestId("balancing-balance-button")).not.toBeDisabled();
    expect(screen.getByTestId("issues-chip-toggle")).toHaveAccessibleName(/1 warning/);
    const mark = screen.getByTestId(`balancing-row-${String(TOTAL_FATS)}-issue`);
    expect(mark).toHaveAttribute("data-severity", Severity.Warning);
  });

  it("shows no issues strip and leaves Balance enabled for an empty report", () => {
    localStorage.setItem(STORAGE_KEYS.balancingTargets, JSON.stringify({ [TOTAL_FATS]: 10 }));
    const main = makeMockRecipe(RecipeID.Main);
    const bridge = makeValidatingBridge([]);
    render(<BalancingView main={main} wasmBridge={bridge} onApplyBalancedMain={vi.fn()} />);

    expect(screen.queryByTestId("issues-chip")).not.toBeInTheDocument();
    expect(
      screen.queryByTestId(`balancing-row-${String(TOTAL_FATS)}-issue`),
    ).not.toBeInTheDocument();
    expect(screen.getByTestId("balancing-balance-button")).not.toBeDisabled();
  });
});

describe("BalancingView Batch size", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  /** The light recipe the spy bridge returns, as if balanced */
  const BALANCED: LightRecipe = [
    ["Whole Milk", 60],
    ["Sucrose", 40],
  ];

  /** Render with one target and a bridge spying on `balance_recipe`, then press Balance. */
  function balanceWithBatchSize(batchSize: number | undefined) {
    localStorage.setItem(STORAGE_KEYS.balancingTargets, JSON.stringify({ [MSNF]: 10 }));
    const balanceSpy = vi.fn<
      (recipe: LightRecipe, targets: BalanceTargets, total: number | undefined) => LightRecipe
    >(() => BALANCED);
    const validateSpy = vi.fn<(...args: unknown[]) => { issues: [] }>(() => ({ issues: [] }));
    const spyBridge = {
      has_ingredient: () => true,
      balance_recipe: balanceSpy,
      validate_recipe_targets: validateSpy,
    } as unknown as WasmBridge;
    const onApply = vi.fn<(balanced: LightRecipe) => void>();
    const main = makeMockRecipe(RecipeID.Main);

    render(
      <BalancingView
        main={main}
        wasmBridge={spyBridge}
        onApplyBalancedMain={onApply}
        batchSize={batchSize}
      />,
    );
    fireEvent.click(screen.getByTestId("balancing-balance-button"));
    return { balanceSpy, validateSpy, onApply, main };
  }

  it("has no total input of its own, as the batch size is set in the recipe editor", () => {
    const main = makeMockRecipe(RecipeID.Main);
    render(<BalancingView main={main} wasmBridge={WASM_BRIDGE} onApplyBalancedMain={vi.fn()} />);
    expect(screen.queryByTestId("balancing-total-input")).not.toBeInTheDocument();
  });

  it("balances the rows as they stand to the batch size, and applies the result as it is", () => {
    const { balanceSpy, onApply, main } = balanceWithBatchSize(1500);
    expect(balanceSpy).toHaveBeenCalledTimes(1);
    const [rows, , total] = balanceSpy.mock.calls[0];
    expect(rows).toEqual(makeLightRecipe(main, () => true));
    expect(total).toBe(1500);
    expect(onApply).toHaveBeenCalledWith(BALANCED);
  });

  it("validates the targets at the batch size, as Balance runs", () => {
    const { validateSpy } = balanceWithBatchSize(1500);
    expect(validateSpy.mock.calls.at(-1)?.[3]).toBe(1500);
  });

  it("balances to the recipe's current total without a batch size", () => {
    const { balanceSpy, main } = balanceWithBatchSize(undefined);
    const rowsTotal = main.ingredientRows.reduce((sum, row) => sum + (row.quantity ?? 0), 0);
    expect(balanceSpy.mock.calls[0][2]).toBe(rowsTotal);
  });
});

describe("BalancingView Auto-balance", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it("renders the Auto toggle", () => {
    const main = makeMockRecipe(RecipeID.Main);
    render(
      <BalancingView
        main={main}
        wasmBridge={WASM_BRIDGE}
        onApplyBalancedMain={vi.fn()}
        autoBalanceState={[false, vi.fn()]}
      />,
    );
    expect(screen.getByTestId("balancing-auto-balance-toggle")).toBeInTheDocument();
  });

  it("balances on mount when auto is on and a target is set", () => {
    localStorage.setItem(STORAGE_KEYS.balancingTargets, JSON.stringify({ [MSNF]: 10 }));
    const main = makeMockRecipe(RecipeID.Main);
    const onApply = vi.fn();
    render(
      <BalancingView
        main={main}
        wasmBridge={WASM_BRIDGE}
        onApplyBalancedMain={onApply}
        autoBalanceState={[true, vi.fn()]}
      />,
    );

    expect(onApply).toHaveBeenCalledTimes(1);
  });

  it("does not balance when auto is off", () => {
    localStorage.setItem(STORAGE_KEYS.balancingTargets, JSON.stringify({ [MSNF]: 10 }));
    const main = makeMockRecipe(RecipeID.Main);
    const onApply = vi.fn();
    render(
      <BalancingView
        main={main}
        wasmBridge={WASM_BRIDGE}
        onApplyBalancedMain={onApply}
        autoBalanceState={[false, vi.fn()]}
      />,
    );

    expect(onApply).not.toHaveBeenCalled();
  });

  it("re-balances when the batch size changes while auto is on", () => {
    localStorage.setItem(STORAGE_KEYS.balancingTargets, JSON.stringify({ [MSNF]: 10 }));
    const main = makeMockRecipe(RecipeID.Main);
    const onApply = vi.fn();
    const props = {
      main,
      wasmBridge: WASM_BRIDGE,
      onApplyBalancedMain: onApply,
      autoBalanceState: [true, vi.fn()] as [boolean, Dispatch<SetStateAction<boolean>>],
    };
    const { rerender } = render(<BalancingView {...props} batchSize={1000} />);

    onApply.mockClear(); // ignore the initial (mount) balance

    rerender(<BalancingView {...props} batchSize={1200} />);
    expect(onApply).toHaveBeenCalledTimes(1);
  });

  it("re-balances when the ingredient set changes while auto is on", () => {
    localStorage.setItem(STORAGE_KEYS.balancingTargets, JSON.stringify({ [MSNF]: 10 }));
    const main = makeMockRecipe(RecipeID.Main);
    const onApply = vi.fn();
    const { rerender } = render(
      <BalancingView
        main={main}
        wasmBridge={WASM_BRIDGE}
        onApplyBalancedMain={onApply}
        autoBalanceState={[true, vi.fn()]}
      />,
    );

    onApply.mockClear(); // ignore the initial (mount) balance

    // Add a valid ingredient to a previously empty row: the balanceable set changes.
    const withAddedIngredient = { ...main, ingredientRows: [...main.ingredientRows] };
    const emptyIdx = withAddedIngredient.ingredientRows.findIndex((r) => r.name === "");
    withAddedIngredient.ingredientRows[emptyIdx] = {
      index: emptyIdx,
      name: "Sucrose",
      quantity: 0,
      ingredient: WASM_BRIDGE.get_ingredient_by_name("Sucrose"),
    };

    rerender(
      <BalancingView
        main={withAddedIngredient}
        wasmBridge={WASM_BRIDGE}
        onApplyBalancedMain={onApply}
        autoBalanceState={[true, vi.fn()]}
      />,
    );

    expect(onApply).toHaveBeenCalledTimes(1);
  });

  /** A solve that always fails, as on infeasible targets the live validation misses. */
  const failingBalance = vi.fn(() => {
    throw new Error("infeasible");
  });
  /** A bridge whose targets pass validation, so balancing stays enabled, but whose solve throws. */
  const throwingBridge = {
    has_ingredient: () => true,
    balance_recipe: failingBalance,
    validate_recipe_targets: () => ({ issues: [] }),
  } as unknown as WasmBridge;

  it("surfaces a balance error when auto-balance fails on mount", () => {
    localStorage.setItem(STORAGE_KEYS.balancingTargets, JSON.stringify({ [MSNF]: 10 }));
    const main = makeMockRecipe(RecipeID.Main);
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      render(
        <BalancingView
          main={main}
          wasmBridge={throwingBridge}
          onApplyBalancedMain={vi.fn()}
          autoBalanceState={[true, vi.fn()]}
        />,
      );

      expect(failingBalance).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId("balancing-balance-button").title).toContain("infeasible");
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });

  it("surfaces a balance error when a target change makes auto-balance fail", () => {
    localStorage.setItem(STORAGE_KEYS.balancingTargets, JSON.stringify({ [MSNF]: 10 }));
    const main = makeMockRecipe(RecipeID.Main);
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      render(
        <BalancingView
          main={main}
          wasmBridge={throwingBridge}
          onApplyBalancedMain={vi.fn()}
          autoBalanceState={[true, vi.fn()]}
        />,
      );

      failingBalance.mockClear(); // ignore the initial (mount) balance

      const input = screen.getByTestId(`balancing-row-${String(MSNF)}-target`);
      fireEvent.change(input, { target: { value: "12" } });

      expect(failingBalance).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId("balancing-balance-button").title).toContain("infeasible");
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });

  it("does not balance an empty main even when auto is on", () => {
    localStorage.setItem(STORAGE_KEYS.balancingTargets, JSON.stringify({ [MSNF]: 10 }));
    const onApply = vi.fn();
    render(
      <BalancingView
        main={makeEmptyRecipe(0)}
        wasmBridge={WASM_BRIDGE}
        onApplyBalancedMain={onApply}
        autoBalanceState={[true, vi.fn()]}
      />,
    );

    expect(onApply).not.toHaveBeenCalled();
  });

  it("does not balance while a target error stands", () => {
    localStorage.setItem(STORAGE_KEYS.balancingTargets, JSON.stringify({ [MSNF]: 10 }));
    const main = makeMockRecipe(RecipeID.Main);
    const balanceSpy = vi.fn(() => []);
    const errorBridge = {
      has_ingredient: () => true,
      balance_recipe: balanceSpy,
      validate_recipe_targets: () => ({
        issues: [{ severity: Severity.Error, keys: [String(MSNF)], message: "infeasible" }],
      }),
    } as unknown as WasmBridge;

    render(
      <BalancingView
        main={main}
        wasmBridge={errorBridge}
        onApplyBalancedMain={vi.fn()}
        autoBalanceState={[true, vi.fn()]}
      />,
    );

    expect(balanceSpy).not.toHaveBeenCalled();
  });

  it("flags the Auto switch as paused, in yellow, when auto is on and a target error stands", () => {
    localStorage.setItem(STORAGE_KEYS.balancingTargets, JSON.stringify({ [MSNF]: 10 }));
    const main = makeMockRecipe(RecipeID.Main);
    const errorBridge = {
      has_ingredient: () => true,
      balance_recipe: vi.fn(() => []),
      validate_recipe_targets: () => ({
        issues: [{ severity: Severity.Error, keys: [String(MSNF)], message: "infeasible" }],
      }),
    } as unknown as WasmBridge;

    render(
      <BalancingView
        main={main}
        wasmBridge={errorBridge}
        onApplyBalancedMain={vi.fn()}
        autoBalanceState={[true, vi.fn()]}
      />,
    );

    const toggle = screen.getByTestId("balancing-auto-balance-toggle");
    expect(toggle).toHaveAttribute("data-paused", "true");
    expect(toggle).toHaveAccessibleName("Auto-balance (paused)");
    expect(toggle).toHaveAttribute("data-state", "paused");
    expect(screen.getByTestId("balancing-auto-balance-track")).toHaveAttribute(
      "data-state",
      "paused",
    );
  });

  it("keeps the Balance label as Auto turns on, showing the state on the Auto half", () => {
    const main = makeMockRecipe(RecipeID.Main);
    const { rerender } = render(
      <BalancingView
        main={main}
        wasmBridge={WASM_BRIDGE}
        onApplyBalancedMain={vi.fn()}
        autoBalanceState={[false, vi.fn()]}
      />,
    );
    expect(screen.getByTestId("balancing-balance-button")).toHaveTextContent(/^Balance$/);
    expect(screen.getByTestId("balancing-auto-balance-track")).toHaveAttribute("data-state", "off");
    // Quiet grey while off, so that Balance stays the one filled button
    const toggle = screen.getByTestId("balancing-auto-balance-toggle");
    expect(toggle).toHaveAttribute("data-state", "off");
    expect(toggle).toHaveClass("bg-page");
    expect(toggle).not.toHaveClass("btn-primary");
    // A repeat icon in place of the word, still named for screen readers and in its tooltip
    expect(toggle).toHaveTextContent(/^$/);
    expect(toggle).toContainElement(screen.getByTestId("balancing-auto-balance-icon"));
    expect(toggle).toHaveAccessibleName("Auto-balance");
    expect(toggle.title).toMatch(/^Auto-balance/);

    rerender(
      <BalancingView
        main={main}
        wasmBridge={WASM_BRIDGE}
        onApplyBalancedMain={vi.fn()}
        autoBalanceState={[true, vi.fn()]}
      />,
    );
    expect(screen.getByTestId("balancing-balance-button")).toHaveTextContent(/^Balance$/);
    expect(screen.getByTestId("balancing-auto-balance-toggle")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByTestId("balancing-auto-balance-track")).toHaveAttribute("data-state", "on");
    expect(screen.getByTestId("balancing-auto-balance-toggle")).toHaveAttribute("data-state", "on");
    expect(screen.getByTestId("balancing-auto-balance-toggle")).not.toHaveClass("bg-page");
  });

  it("does not flag the Auto toggle as paused when auto is off despite a target error", () => {
    localStorage.setItem(STORAGE_KEYS.balancingTargets, JSON.stringify({ [MSNF]: 10 }));
    const main = makeMockRecipe(RecipeID.Main);
    const errorBridge = {
      has_ingredient: () => true,
      balance_recipe: vi.fn(() => []),
      validate_recipe_targets: () => ({
        issues: [{ severity: Severity.Error, keys: [String(MSNF)], message: "infeasible" }],
      }),
    } as unknown as WasmBridge;

    render(
      <BalancingView
        main={main}
        wasmBridge={errorBridge}
        onApplyBalancedMain={vi.fn()}
        autoBalanceState={[false, vi.fn()]}
      />,
    );

    const toggle = screen.getByTestId("balancing-auto-balance-toggle");
    expect(toggle).toHaveAttribute("data-paused", "false");
    expect(toggle).not.toHaveClass("opacity-50");
  });

  it("clicking the Auto toggle turns it on and de-emphasizes the Balance button", () => {
    localStorage.setItem(STORAGE_KEYS.balancingTargets, JSON.stringify({ [MSNF]: 10 }));
    const main = makeMockRecipe(RecipeID.Main);

    /** Owns the auto-balance toggle state so clicking the toggle updates it. */
    function StatefulAutoView() {
      const autoBalanceState = useState(false);
      return (
        <BalancingView
          main={main}
          wasmBridge={WASM_BRIDGE}
          onApplyBalancedMain={vi.fn()}
          autoBalanceState={autoBalanceState}
        />
      );
    }
    render(<StatefulAutoView />);

    const toggle = screen.getByTestId("balancing-auto-balance-toggle");
    const balance = screen.getByTestId("balancing-balance-button");
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect(balance).not.toHaveClass("opacity-50");

    act(() => {
      fireEvent.click(toggle);
    });

    expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(balance).toHaveClass("opacity-50");
  });
});

describe("BalancingView Set from current", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it("renders the fill-from-current (M) button with balancing support", () => {
    const main = makeMockRecipe(RecipeID.Main);
    render(<BalancingView main={main} wasmBridge={WASM_BRIDGE} onApplyBalancedMain={vi.fn()} />);
    expect(screen.getByTestId("balancing-fill-all-main")).toBeInTheDocument();
  });

  it("populates targets for watched keys from the current recipe when clicked", () => {
    const main = makeMockRecipe(RecipeID.Main);
    render(<BalancingView main={main} wasmBridge={WASM_BRIDGE} onApplyBalancedMain={vi.fn()} />);

    const msnfInput = screen.getByTestId<HTMLInputElement>(`balancing-row-${String(MSNF)}-target`);
    expect(msnfInput.value).toBe("");

    fireEvent.click(screen.getByTestId("balancing-fill-all-main"));

    // The filled value is a finite number snapped to the target composition-value format.
    const parsed = parseFloat(msnfInput.value);
    expect(Number.isFinite(parsed)).toBe(true);
    expect(parsed).toBe(roundToCompositionValueFormat(parsed));
  });
});

describe("BalancingView Clear all targets", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it("is disabled when no targets are set", () => {
    const main = makeMockRecipe(RecipeID.Main);
    render(<BalancingView main={main} wasmBridge={WASM_BRIDGE} onApplyBalancedMain={vi.fn()} />);
    expect(screen.getByTestId("balancing-clear-targets")).toBeDisabled();
  });

  it("clears every target and empties localStorage when clicked", () => {
    localStorage.setItem(
      STORAGE_KEYS.balancingTargets,
      JSON.stringify({ [MSNF]: 9.5, [TOTAL_SOLIDS]: 40 }),
    );
    const main = makeMockRecipe(RecipeID.Main);
    render(<BalancingView main={main} wasmBridge={WASM_BRIDGE} onApplyBalancedMain={vi.fn()} />);

    const msnfInput = screen.getByTestId<HTMLInputElement>(`balancing-row-${String(MSNF)}-target`);
    expect(msnfInput.value).toBe("9.5");

    fireEvent.click(screen.getByTestId("balancing-clear-targets"));

    expect(msnfInput.value).toBe("");
    const stored = JSON.parse(
      localStorage.getItem(STORAGE_KEYS.balancingTargets) ?? "{}",
    ) as Record<string, number>;
    expect(Object.keys(stored)).toHaveLength(0);
  });

  it("leaves priorities untouched when clearing targets", () => {
    localStorage.setItem(STORAGE_KEYS.balancingTargets, JSON.stringify({ [MSNF]: 9.5 }));
    localStorage.setItem(
      STORAGE_KEYS.balancingPriorities,
      JSON.stringify({ [MSNF]: Priority.High }),
    );
    const main = makeMockRecipe(RecipeID.Main);
    render(<BalancingView main={main} wasmBridge={WASM_BRIDGE} onApplyBalancedMain={vi.fn()} />);

    fireEvent.click(screen.getByTestId("balancing-clear-targets"));

    const stored = JSON.parse(
      localStorage.getItem(STORAGE_KEYS.balancingPriorities) ?? "{}",
    ) as Record<string, unknown>;
    expect(stored[MSNF]).toBe(Priority.High);
  });
});
