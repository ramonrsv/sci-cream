import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";

import {
  allRecipeEntries,
  FpdKey,
  new_ingredient_database_seeded_from_embedded_data,
  Bridge as WasmBridge,
} from "@workspace/sci-cream";

import { makeWasmResources, useSeededWasmResources } from "@/lib/resources/wasm";
import { formatTemp } from "@/lib/temperature";

vi.mock("@/lib/resources/wasm", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/resources/wasm")>();
  return { ...actual, useSeededWasmResources: vi.fn() };
});

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

const { HomeFigure } = await import("./home-figure");

/** The figure's recipe, as the Recipes page lists it. */
const ENTRY = allRecipeEntries.find(
  ({ author, name }) => author === "Underbelly" && name === '"Double Origin" Chocolate Ice Cream',
)!;

beforeEach(() => {
  const bridge = new WasmBridge(new_ingredient_database_seeded_from_embedded_data());
  vi.mocked(useSeededWasmResources).mockReturnValue([makeWasmResources(bridge), vi.fn()]);
});

afterEach(() => cleanup());

describe("HomeFigure", () => {
  it("draws Underbelly's chocolate with the calculator's freezing curves chart", () => {
    render(<HomeFigure />);
    const chart = screen.getByTestId("freezing-curves-chart");
    expect(chart.querySelector('[data-series="Recipe"] [data-line="hardness"]')).not.toBeNull();
    expect(chart.querySelector('[data-series="Recipe"] [data-line="frozen-water"]')).not.toBeNull();
    expect(screen.getByText(ENTRY.name)).toBeInTheDocument();
    expect(screen.getByText("by Underbelly")).toBeInTheDocument();
  });

  it("shows the full range, from where the mix starts to freeze, with a key to the lines", () => {
    render(<HomeFigure />);
    expect(screen.getByText(/Starts freezing/)).toBeInTheDocument();
    expect(screen.getByText("Hardness")).toBeInTheDocument();
    expect(screen.getByText("Frozen water")).toBeInTheDocument();
  });

  it("moves the chart's readout with the arrow keys", () => {
    render(<HomeFigure />);
    const chart = screen.getByRole("slider");
    expect(chart.querySelector('[data-mark="readout"]')).toBeNull();
    fireEvent.keyDown(chart, { key: "ArrowUp" });
    expect(chart).toHaveAttribute("aria-valuenow", "-17.5");
    expect(chart.querySelector('[data-mark="readout"]')).not.toBeNull();
  });

  it("states the serving temperature the graph marks, as the crate computes it", () => {
    const bridge = new WasmBridge(new_ingredient_database_seeded_from_embedded_data());
    const mix = bridge.calculate_recipe_mix_properties(ENTRY.recipe, ENTRY.evaporation);
    const servingTemp = mix.get_fpd(FpdKey.ServingTemp);
    mix.free();
    bridge.free();

    render(<HomeFigure />);
    expect(screen.getByRole("figure").textContent).toContain(formatTemp(servingTemp));
  });

  it("links to the Reference chapter on freezing curves", () => {
    render(<HomeFigure />);
    expect(screen.getByRole("link", { name: "how freezing curves work" })).toHaveAttribute(
      "href",
      "/docs/reference/freezing-point-depression",
    );
  });
});
