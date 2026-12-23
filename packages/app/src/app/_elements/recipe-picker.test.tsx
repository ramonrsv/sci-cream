import "@testing-library/jest-dom/vitest";

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { act, cleanup, render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import {
  RECENT_RECIPES_MAX,
  RecipePicker,
  matchPickerRecipes,
  useRecentRecipes,
} from "@/app/_elements/recipe-picker";
import type { AddableRecipe } from "@/lib/batch/builder";

/** A source with one row, enough for the picker, which reads only the id, name and qualifier */
function source(id: string, name: string, detail?: string): AddableRecipe {
  return {
    id,
    name,
    ...(detail === undefined ? {} : { detail }),
    versions: [{ name, rows: [["Sucrose", 100]] }],
  };
}

/** Calculator slots first, then saved recipes, as the make-recipe page lists its sources */
const RECIPES: AddableRecipe[] = [
  source("slot:0", "Chocolate Gelato", "Recipe"),
  source("slot:1", "Vanilla Base", "Ref A"),
  source("recipe:1", "Strawberry Sorbet", "3 versions"),
  source("recipe:2", "Dark Chocolate"),
  source("recipe:3", "Vanilla"),
];

const ids = (list: AddableRecipe[]) => list.map(({ id }) => id);

describe("matchPickerRecipes", () => {
  it("returns every recipe, in order, for an empty or blank query", () => {
    expect(ids(matchPickerRecipes(RECIPES, ""))).toEqual(ids(RECIPES));
    expect(ids(matchPickerRecipes(RECIPES, "  "))).toEqual(ids(RECIPES));
  });

  it("puts an exact name first, then names that start with it, then a word that does", () => {
    expect(ids(matchPickerRecipes(RECIPES, "vanilla"))).toEqual(["recipe:3", "slot:1"]);
    expect(ids(matchPickerRecipes(RECIPES, "chocolate"))).toEqual(["slot:0", "recipe:2"]);
  });

  it("matches a slot by its qualifier, after every name match", () => {
    expect(ids(matchPickerRecipes(RECIPES, "ref a"))).toEqual(["slot:1"]);
    expect(ids(matchPickerRecipes(RECIPES, "ref"))).toEqual(["slot:1"]);
  });

  it("finds nothing for a query no recipe holds", () => {
    expect(matchPickerRecipes(RECIPES, "pistachio")).toEqual([]);
  });
});

describe("useRecentRecipes", () => {
  beforeEach(() => localStorage.clear());

  it("keeps picks newest first, without repeats, up to its limit", () => {
    const { result } = renderHook(() => useRecentRecipes());

    act(() => result.current[1]("recipe:1"));
    act(() => result.current[1]("slot:0"));
    act(() => result.current[1]("recipe:1"));
    expect(result.current[0]).toEqual(["recipe:1", "slot:0"]);

    for (let i = 0; i < RECENT_RECIPES_MAX + 2; i++) {
      act(() => result.current[1](`recipe:${String(10 + i)}`));
    }
    expect(result.current[0]).toHaveLength(RECENT_RECIPES_MAX);
    expect(result.current[0][0]).toBe(`recipe:${String(10 + RECENT_RECIPES_MAX + 1)}`);
  });

  it("keeps its picks apart from the ingredient picker's", () => {
    const { result } = renderHook(() => useRecentRecipes());
    act(() => result.current[1]("recipe:1"));

    expect(localStorage.getItem("recent-ingredients")).toBeNull();
  });
});

describe("RecipePicker", () => {
  afterEach(() => cleanup());

  /** Render the picker over {@link RECIPES}, recording the ids it picks */
  function renderPicker(recent: string[] = [], inBatch: string[] = []) {
    const picked: string[] = [];
    render(
      <RecipePicker
        recipes={RECIPES}
        recent={recent}
        inBatch={new Set(inBatch)}
        onPick={(id) => picked.push(id)}
      />,
    );
    return picked;
  }

  /** The rendered options, in list order: the list is virtual, so order by `data-index` */
  const options = () =>
    screen
      .getAllByTestId("recipe-picker-option")
      .sort((a, b) => Number(a.dataset.index) - Number(b.dataset.index));

  it("focuses its search, and lists recent picks first, then the rest", () => {
    renderPicker(["recipe:2", "recipe:99"]);

    expect(screen.getByLabelText("Add a recipe…")).toHaveFocus();
    expect(screen.getByText("Recent, then all")).toBeInTheDocument();
    expect(options()).toHaveLength(RECIPES.length);
    expect(options()[0]).toHaveTextContent("Dark Chocolate");
    expect(options()[1]).toHaveTextContent("Chocolate Gelato");
  });

  it("says where each recipe comes from, and that the batch already has it", () => {
    renderPicker([], ["slot:1"]);

    expect(options().map((option) => option.textContent)).toEqual([
      "Chocolate GelatoRecipe",
      "Vanilla BaseRef A · in batch",
      "Strawberry Sorbet3 versions",
      "Dark ChocolateSaved",
      "VanillaSaved",
    ]);
  });

  it("keeps a saved recipe's version count once the batch has it", () => {
    renderPicker([], ["recipe:1", "recipe:2"]);

    expect(options()[2]).toHaveTextContent("Strawberry Sorbet3 versions · in batch");
    expect(options()[3]).toHaveTextContent("Dark ChocolateSaved · in batch");
  });

  it("picks the first match with Enter", async () => {
    const user = userEvent.setup();
    const picked = renderPicker();

    await user.type(screen.getByLabelText("Add a recipe…"), "vanilla");
    expect(screen.getByText("Matches")).toBeInTheDocument();

    await user.keyboard("{Enter}");
    expect(picked).toEqual(["recipe:3"]);
  });

  it("picks the option moved to with the arrow keys", async () => {
    const user = userEvent.setup();
    const picked = renderPicker();

    await user.type(screen.getByLabelText("Add a recipe…"), "vanilla");
    await user.keyboard("{ArrowDown}{Enter}");
    expect(picked).toEqual(["slot:1"]);
  });

  it("picks an option clicked", async () => {
    const user = userEvent.setup();
    const picked = renderPicker();

    await user.click(options()[2]);
    expect(picked).toEqual(["recipe:1"]);
  });

  it("says so when nothing matches", async () => {
    const user = userEvent.setup();
    renderPicker();

    await user.type(screen.getByLabelText("Add a recipe…"), "zzz");
    expect(screen.queryAllByTestId("recipe-picker-option")).toHaveLength(0);
    expect(screen.getByText("No recipes match.")).toBeInTheDocument();
  });
});
