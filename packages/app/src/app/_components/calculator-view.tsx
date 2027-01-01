"use client";

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ResponsiveGridLayout,
  ResponsiveLayouts,
  getBreakpointFromWidth,
  useContainerWidth,
  type Layout,
} from "react-grid-layout";
import { PropKey, detectProfile, type LightRecipe } from "@workspace/sci-cream";

import { CompositionBreakdownPanel } from "@/app/_components/composition-breakdown-panel";
import { PropertiesOverviewPanel } from "@/app/_components/properties-overview-panel";
import { PropertiesPanel } from "@/app/_components/properties-panel";
import { PropertiesChartPanel } from "@/app/_components/properties-chart-panel";
import { FpdGraphPanel } from "@/app/_components/fpd-graph-panel";
import { BalancingPanel } from "@/app/_components/balancing-panel";
import {
  makeBalancedRecipeUpdates,
  makeEmptyRecipeContext,
  makeUpdatedRecipe,
  makeUpdatedRecipeContext,
} from "@/lib/recipe/recipe";
import { RecipeEditorPanel } from "@/app/_components/recipe-editor-panel";
import { LAYOUT_EDIT_HINT } from "@/app/_elements/layout-edit-controls";
import { SegmentedToggle } from "@/app/_elements/selects/segmented-toggle";
import { TabBar, tabPanelProps } from "@/app/_elements/tabs";
import { useNavbarContext } from "@/app/navbar";
import { GridDebugBar, GridDebugLabel } from "@/app/_elements/grid-debug";
import type { TargetsMap } from "@/app/_elements/balancing/balancing";
import { useSeededWasmResources } from "@/lib/resources/wasm";
import { REACT_GRID_ROW_HEIGHT } from "@/lib/styles/sizes";
import {
  DEFAULT_GRID_LAYOUTS,
  GRID_BREAKPOINTS,
  GRID_COLS,
  type GridPanelId,
} from "@/lib/calculator-grid";
import { loadStoredLayouts, onLayoutReset, saveLayouts } from "@/lib/calculator-layout";
import { CALCULATOR_TAB_PANELS, CalculatorTab } from "@/lib/calculator-tab";
import { leafKey, STORAGE_KEYS } from "@/lib/storage-keys";
import { useIsNarrow } from "@/lib/hooks/use-is-narrow";
import { usePersistedState } from "@/lib/hooks/use-persisted-state";
import { useRetainedState } from "@/lib/hooks/use-retained-state";
import {
  DEFAULT_PROFILE_SETTING,
  getComposedRanges,
  isValidProfileSetting,
  resolveProfile,
  type ProfileSetting,
} from "@/lib/sci-cream/profile";
import { useGridDebug } from "@/lib/hooks/use-grid-debug";
import { STATE_VAL, STATE_SET } from "@/lib/util";

/**
 * The calculator: responsive drag-and-drop grid of recipe and major display components
 *
 * The layout is defined as a set of breakpoint-specific configurations, which are passed to
 * `ResponsiveGridLayout` to automatically switch between them based on the container width.
 *
 * Panels stay put until the header's Edit layout is pressed. While editing, each can be moved
 * by its grip and resized horizontally and vertically; Done or Esc ends it.
 *
 * On a phone the panels take turns in tabs instead, each filling the screen and scrolling inside.
 * There is no grid there, and the other tabs' panels stay mounted, so how they're set stays too.
 * Crossing between the two layouts mounts the panels afresh, keeping only what is held here.
 *
 * `RecipeEditor`'s slot toggle opens on the slot retained for it, default 0 ('Recipe'). Loading
 * a recipe into a slot from another route sets it first, see `useOpenCalculator`.
 */
export function CalculatorView() {
  // `measureBeforeMount: true` keeps `mounted` false until the real width is measured, so the
  // `{mounted && ...}` gate defers the grid's first render until width measurement and layout
  // hydration have batched. Otherwise the grid mounts at the placeholder width with default
  // layouts and races a width change against stored-layout adoption, which a client-side
  // navigation (unlike a full refresh) can settle back to defaults.
  const { width, containerRef, mounted } = useContainerWidth({ measureBeforeMount: true });

  const [wasmResources] = useSeededWasmResources();

  // Moving and resizing is off until the header's Edit layout turns it on.
  const { editingLayout: editing } = useNavbarContext();

  const id = useId();
  const isNarrow = useIsNarrow();
  const [tab, setTab] = useRetainedState<CalculatorTab>(
    leafKey(STORAGE_KEYS.calculatorTabs, "tab"),
    CalculatorTab.Recipe,
  );
  // The panel each tab was last switched to, by tab; one that never was shows its first
  const [pickedPanels, setPickedPanels] = useRetainedState<
    Partial<Record<CalculatorTab, GridPanelId>>
  >(leafKey(STORAGE_KEYS.calculatorTabs, "panels"), {});
  const tabPanels = CALCULATOR_TAB_PANELS[tab];
  const shownPanel = pickedPanels[tab] ?? tabPanels[0].value;

  const recipeCtxState = useState(() => makeEmptyRecipeContext());
  const [recipeContext, setRecipeContext] = recipeCtxState;
  const recipes = recipeContext.recipes;

  // Continuous-balance mode: session-only, off by default; a quantity edit or paste stops it.
  const autoBalanceState = useState(false);

  // Balancing targets: persisted, edited by the Balancing panel, read by the properties chart.
  const targetsState = usePersistedState<TargetsMap>(STORAGE_KEYS.balancingTargets, {});

  // Batch size: persisted, set in the recipe editor, kept by the Balancing panel's Balance.
  const batchSizeState = usePersistedState<number | undefined>(STORAGE_KEYS.batchSize, undefined);

  // The profile the main recipe is graded against: persisted, its "auto"s read from the recipe.
  const profileSettingState = usePersistedState<ProfileSetting>(
    STORAGE_KEYS.calculatorProfile,
    DEFAULT_PROFILE_SETTING,
    { isValid: isValidProfileSetting },
  );
  const profileSetting = profileSettingState[STATE_VAL];

  const mainMixProperties = recipes[0].mixProperties;
  const { ranges, issues, detected } = useMemo(() => {
    const detected = detectProfile(profileSetting.style, mainMixProperties);
    return { ...getComposedRanges(resolveProfile(profileSetting, detected)), detected };
  }, [profileSetting, mainMixProperties]);

  /** Apply a balanced light recipe (from `Bridge.balance_recipe`) onto the main recipe (slot 0) */
  const onApplyBalancedMain = (balanced: LightRecipe) => {
    const current = recipeContext.recipes[0];
    const updates = makeBalancedRecipeUpdates(current, balanced, wasmResources.hasIngredient);
    const updated = makeUpdatedRecipe(current, updates, wasmResources);
    setRecipeContext((prev) => makeUpdatedRecipeContext(prev, [updated]));
  };

  const recipeEditorPanelProps = {
    recipeCtxState,
    onUserQuantityEdit: () => autoBalanceState[STATE_SET](false),
    batchSizeState,
  };

  const balancingPanelProps = {
    recipes,
    wasmBridge: wasmResources.wasmBridge,
    onApplyBalancedMain,
    autoBalanceState,
    targetsState,
    batchSize: batchSizeState[STATE_VAL],
  };

  const propertiesChartPanelProps = { recipes, ranges, targets: targetsState[STATE_VAL] };
  const profileProps = { settingState: profileSettingState, detected };
  const overviewPanelProps = { profile: profileProps, issues, main: recipes[0], ranges };
  const fpdGraphPanelProps = { recipes, servingRange: ranges.get(PropKey.ServingTemp) };

  const [layouts, setLayouts] = useState<ResponsiveLayouts>(DEFAULT_GRID_LAYOUTS);
  const hydratedRef = useRef(false);

  // Hydrate stored layouts on mount; falls through to defaults when storage is empty or its
  // schema (version/fingerprint) no longer matches the current panel set.
  useEffect(() => {
    const stored = loadStoredLayouts(DEFAULT_GRID_LAYOUTS);
    // Stored layouts can be read only after hydration, so the restore lands in this mount effect.
    if (stored) setLayouts(stored); // eslint-disable-line react-hooks/set-state-in-effect
    hydratedRef.current = true;
  }, []);

  // Persist on every committed layout change. Skipped until hydration completes so the initial
  // mount with default layouts doesn't clobber the stored value before we can read it.
  const handleLayoutChange = (_: Layout, allLayouts: ResponsiveLayouts) => {
    if (!hydratedRef.current) return;
    setLayouts(allLayouts);
    saveLayouts(allLayouts);
  };

  // Listen for reset events fired by the Header's "Reset layout" button (which lives outside
  // this component's React tree); fall back to the hardcoded defaults when one arrives.
  useEffect(() => {
    return onLayoutReset(() => setLayouts(DEFAULT_GRID_LAYOUTS));
  }, []);

  // `?grid-debug` overlay, outside production: item geometry and the active breakpoint's layout
  const gridDebug = useGridDebug();
  const breakpoint = getBreakpointFromWidth(GRID_BREAKPOINTS, width);
  const layout = layouts[breakpoint] ?? [];

  /** Each panel, in render order */
  // prettier-ignore
  const panels: Record<GridPanelId, ReactNode> = {
    "recipe":      <RecipeEditorPanel {...recipeEditorPanelProps} />,
    "properties":  <PropertiesPanel recipes={recipes} />,
    "composition": <CompositionBreakdownPanel recipes={recipes} />,
    "props-chart": <PropertiesChartPanel {...propertiesChartPanelProps} />,
    "fpd-graph":   <FpdGraphPanel {...fpdGraphPanelProps} />,
    "balancing":   <BalancingPanel {...balancingPanelProps} />,
    "overview":    <PropertiesOverviewPanel {...overviewPanelProps} />,
  };

  const panelEntries = Object.entries(panels) as [GridPanelId, ReactNode][];

  return (
    <div
      ref={containerRef}
      className={`page-gutters page-margins calculator-grid ${editing ? "layout-editing" : ""}`}
    >
      {isNarrow && (
        // Server-rendered as if narrow, so this hides the tabs on wider screens until hydration
        <div className="page-fill flex flex-col gap-3 md:hidden">
          <TabBar
            id={id}
            value={tab}
            onChange={setTab}
            tabs={Object.values(CalculatorTab).map((value) => ({ value }))}
            ariaLabel="Calculator"
          />
          <div {...tabPanelProps(id, tab)} className="tab-panel flex min-h-0 flex-1 flex-col gap-3">
            {tabPanels.length > 1 && (
              <SegmentedToggle
                value={shownPanel}
                onChange={(panel) => setPickedPanels((prev) => ({ ...prev, [tab]: panel }))}
                options={tabPanels}
                ariaLabel={tab}
                surface="raised"
                className="*:h-9 *:flex-1 *:justify-center"
              />
            )}
            {mounted &&
              panelEntries.map(([i, panel]) => (
                <div key={i} className={i === shownPanel ? "min-h-0 flex-1" : "hidden"}>
                  {panel}
                </div>
              ))}
          </div>
        </div>
      )}
      {!isNarrow && mounted && gridDebug && (
        <GridDebugBar
          breakpoint={breakpoint}
          cols={GRID_COLS[breakpoint]}
          width={width}
          layout={layout}
        />
      )}
      {!isNarrow && mounted && (
        <ResponsiveGridLayout
          breakpoints={GRID_BREAKPOINTS}
          width={width}
          cols={GRID_COLS}
          layouts={layouts}
          onLayoutChange={handleLayoutChange}
          rowHeight={REACT_GRID_ROW_HEIGHT}
          margin={[20, 20]}
          containerPadding={[0, 0]}
          dragConfig={{ enabled: editing, handle: ".drag-handle" }}
          resizeConfig={{ enabled: editing }}
        >
          {panelEntries.map(([i, panel]) => (
            <div key={i}>
              {panel}
              {gridDebug && <GridDebugLabel i={i} layout={layout} />}
            </div>
          ))}
        </ResponsiveGridLayout>
      )}
      {editing && (
        <div role="status" id="layout-edit-hint" className="layout-edit-hint">
          {LAYOUT_EDIT_HINT}
        </div>
      )}
    </div>
  );
}
