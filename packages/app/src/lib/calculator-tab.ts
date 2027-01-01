import type { GridPanelId } from "@/lib/calculator-grid";

/**
 * The tabs that share out the calculator's panels on a phone, in order. Each value is its tab's
 * label. Apart from the calculator's component so that the browser tests can import it.
 */
export enum CalculatorTab {
  Recipe = "Recipe",
  Overview = "Overview",
  Balance = "Balance",
  Charts = "Charts",
  Tables = "Tables",
}

/**
 * The panels of each tab, by the name in their header. A tab with several shows one at a time,
 * the first by default, under a switch that lists them.
 */
export const CALCULATOR_TAB_PANELS: Record<CalculatorTab, { value: GridPanelId; label: string }[]> =
  {
    [CalculatorTab.Recipe]: [{ value: "recipe", label: "Recipe" }],
    [CalculatorTab.Overview]: [{ value: "overview", label: "Overview" }],
    [CalculatorTab.Balance]: [{ value: "balancing", label: "Balancing" }],
    [CalculatorTab.Charts]: [
      { value: "props-chart", label: "Compare" },
      { value: "fpd-graph", label: "Freezing Curves" },
    ],
    [CalculatorTab.Tables]: [
      { value: "properties", label: "Properties" },
      { value: "composition", label: "Breakdown" },
    ],
  };
