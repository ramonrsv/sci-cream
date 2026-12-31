import "@testing-library/jest-dom/vitest";

import { describe, it, expect, beforeAll, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import type { Bridge } from "@workspace/sci-cream";

import { IngredientFigures, ingredientFigures } from "@/app/_elements/ingredient-figures";

afterEach(cleanup);

let bridge: Bridge;

beforeAll(async () => {
  const { Bridge, new_ingredient_database_seeded_from_embedded_data } =
    await import("@workspace/sci-cream");
  bridge = new Bridge(new_ingredient_database_seeded_from_embedded_data());
});

/** Render the figures of the built-in ingredient named `name` */
const renderFigures = (name: string) =>
  render(<IngredientFigures ingredient={bridge.get_ingredient_by_name(name)} />);

/** Each tile's label, value, and full name, in order */
const tiles = () =>
  [...screen.getByTestId("ingredient-figures").children].map((tile) => [
    ...[...tile.children].map((line) => line.textContent),
    tile.getAttribute("title"),
  ]);

describe("IngredientFigures", () => {
  it("shows the figures that matter most for the category, named in full on hover", () => {
    renderFigures("3.25% Milk");
    expect(tiles()).toEqual([
      ["Fats", "3.25", "Total Fats"],
      ["MSNF", "8.71", "Milk Solids Non-Fat"],
      ["Proteins", "3.27", "Total Proteins"],
      ["Sugars", "4.75", "Total Sugars"],
      ["PAC", "7.94", "Total PAC"],
    ]);
    expect(screen.getByText("Per 100 g")).toBeInTheDocument();
  });

  it("shows an alias's figures as its target's", () => {
    renderFigures("Whole Milk");
    const alias = tiles();
    cleanup();
    renderFigures("3.25% Milk");
    expect(tiles()).toEqual(alias);
  });

  it("keeps a zero beside other figures", () => {
    renderFigures("0% Milk");
    expect(tiles()[0]).toEqual(["Fats", "0", "Total Fats"]);
  });

  it.each(["Water", "Essential Oil"])("shows nothing where every figure is zero: %s", (name) => {
    expect(ingredientFigures(bridge.get_ingredient_by_name(name))).not.toHaveLength(0);
    const { container } = renderFigures(name);
    expect(container).toBeEmptyDOMElement();
  });

  it("follows the ingredient it is given", () => {
    const { rerender } = renderFigures("Water");
    expect(screen.queryByTestId("ingredient-figures")).toBeNull();
    rerender(<IngredientFigures ingredient={bridge.get_ingredient_by_name("Sucrose")} />);
    expect(tiles().map(([label]) => label)).toEqual(["Solids", "Sugars", "POD", "PAC"]);
  });
});
