import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import {
  allRecipeEntries,
  new_ingredient_database_seeded_from_embedded_data,
  Bridge as WasmBridge,
} from "@workspace/sci-cream";

import type { RecipeSummary } from "@/lib/recipe/recipe";
import { makeWasmResources, useSeededWasmResources } from "@/lib/resources/wasm";
import { formatTemp } from "@/lib/temperature";

vi.mock("@/lib/resources/wasm", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/resources/wasm")>();
  return { ...actual, useSeededWasmResources: vi.fn() };
});

// The canvas chart is `FpdGraph`'s own test's subject; this one checks what the figure hands it
vi.mock("@/app/_elements/charts/fpd-graph", () => ({
  FpdGraph: ({ main }: { main: RecipeSummary }) => (
    <div data-testid="fpd-graph" data-recipe={main.name} />
  ),
}));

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
  it("draws Underbelly's chocolate with the calculator's FPD graph", () => {
    render(<HomeFigure />);
    expect(screen.getByTestId("fpd-graph")).toHaveAttribute("data-recipe", ENTRY.name);
    expect(screen.getByText("by Underbelly")).toBeInTheDocument();
  });

  it("states the serving temperature the graph marks, as the crate computes it", () => {
    const bridge = new WasmBridge(new_ingredient_database_seeded_from_embedded_data());
    const mix = bridge.calculate_recipe_mix_properties(ENTRY.recipe, ENTRY.evaporation);
    const servingTemp = mix.fpd.serving_temp;
    mix.free();
    bridge.free();

    render(<HomeFigure />);
    // Raw text: the matcher would collapse the no-break space `formatTemp` puts before the unit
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
