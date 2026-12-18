import "@testing-library/jest-dom/vitest";

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";

import { AddToRecipeAction } from "@/app/_elements/add-to-recipe";
import { recipeIdxKey } from "@/app/_elements/selects/recipe-select";
import { RetainedStateContext } from "@/lib/hooks/use-retained-state";
import {
  getRecipeStoresFromStorage,
  parseRecipeString,
  setRecipeStoresToStorage,
} from "@/lib/recipe/recipe";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import { RECIPE_TOTAL_ROWS } from "@/lib/styles/sizes";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

/** The `[name, quantityStr]` rows of the calculator's main recipe, as stored */
const mainRows = () => parseRecipeString(getRecipeStoresFromStorage()[0].serializedRows);

/** Store `rows` as the main recipe, with two empty reference slots */
function storeMain(rows: string[]) {
  setRecipeStoresToStorage([
    { name: "Mine", serializedRows: rows.join("\n") },
    { name: "", serializedRows: "" },
    { name: "", serializedRows: "" },
  ]);
}

const addButton = () => screen.getByRole("button", { name: "Add to recipe" });

describe("AddToRecipeAction", () => {
  it("adds the ingredient to an empty main recipe, with no quantity", () => {
    render(<AddToRecipeAction name="Whole Milk" />);
    fireEvent.click(addButton());
    expect(mainRows()).toEqual([["Whole Milk", ""]]);
  });

  it("adds after the recipe's rows, leaving the reference slots alone", () => {
    storeMain(["Sucrose\t100"]);
    render(<AddToRecipeAction name="Whole Milk" />);
    fireEvent.click(addButton());
    expect(mainRows()).toEqual([
      ["Sucrose", "100"],
      ["Whole Milk", ""],
    ]);
    expect(getRecipeStoresFromStorage()[0].name).toBe("Mine");
    expect(getRecipeStoresFromStorage()[1].serializedRows).toBe("");
  });

  it("marks the ingredient in the recipe once added, with a link to the calculator", () => {
    render(<AddToRecipeAction name="Whole Milk" />);
    fireEvent.click(addButton());
    expect(screen.queryByRole("button", { name: "Add to recipe" })).not.toBeInTheDocument();
    expect(screen.getByText("In recipe")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open/ })).toHaveAttribute("href", "/calculator");
    expect(screen.getByRole("link", { name: /Open/ })).toHaveFocus();
  });

  it("shows an ingredient already in the recipe as in it", () => {
    storeMain(["Whole Milk\t500"]);
    render(<AddToRecipeAction name="Whole Milk" />);
    expect(screen.getByText("In recipe")).toBeInTheDocument();
  });

  it("opens the calculator on the main recipe", () => {
    storeMain(["Whole Milk\t500"]);
    const retained = new Map<string, unknown>([[recipeIdxKey(STORAGE_KEYS.recipeEditorPanel), 2]]);
    render(
      <RetainedStateContext value={retained}>
        <AddToRecipeAction name="Whole Milk" />
      </RetainedStateContext>,
    );
    const link = screen.getByRole("link", { name: /Open/ });
    link.addEventListener("click", (e) => e.preventDefault());
    fireEvent.click(link);
    expect(retained.get(recipeIdxKey(STORAGE_KEYS.recipeEditorPanel))).toBe(0);
  });

  it("disables adding to a recipe with no row left", () => {
    storeMain(Array.from({ length: RECIPE_TOTAL_ROWS }, (_, idx) => `Ing ${idx}\t10`));
    render(<AddToRecipeAction name="Whole Milk" />);
    expect(addButton()).toBeDisabled();
    expect(addButton()).toHaveAttribute("title", `The recipe has all ${RECIPE_TOTAL_ROWS} rows`);
  });
});
