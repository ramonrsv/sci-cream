import "@testing-library/jest-dom/vitest";

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { act, cleanup, render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { Category, allSpecEntries, isSpecEntryAlias } from "@workspace/sci-cream";

import {
  IngredientPicker,
  RECENT_INGREDIENTS_MAX,
  makePickerIngredients,
  matchPickerIngredients,
  useRecentIngredients,
  type PickerIngredient,
} from "@/app/_elements/ingredient-picker";
import { makeWasmResourcesFromEmbeddedData } from "@/lib/resources/wasm";

/** A small list to rank, in the sorted order the picker is given */
const INGREDIENTS: PickerIngredient[] = [
  { name: "2% Milk", category: Category.Dairy },
  { name: "3.25% Milk", category: Category.Dairy },
  { name: "Cocoa Powder", category: Category.Chocolate },
  { name: "Skim Milk Powder", category: Category.Dairy },
  { name: "Sucrose", category: Category.Sweetener },
  { name: "Whole Milk", category: Category.Dairy, aliasFor: "3.25% Milk" },
  { name: "Whole Milk Powder", category: Category.Dairy },
];

const names = (list: PickerIngredient[]) => list.map(({ name }) => name);

describe("matchPickerIngredients", () => {
  it("returns every ingredient, in order, for an empty or blank query", () => {
    expect(names(matchPickerIngredients(INGREDIENTS, ""))).toEqual(names(INGREDIENTS));
    expect(names(matchPickerIngredients(INGREDIENTS, "  "))).toEqual(names(INGREDIENTS));
  });

  it("puts an exact name first, then names that start with the query", () => {
    expect(names(matchPickerIngredients(INGREDIENTS, "whole milk"))).toEqual([
      "Whole Milk",
      "Whole Milk Powder",
    ]);
  });

  it("matches an alias by the ingredient it stands for, after the name matches", () => {
    expect(names(matchPickerIngredients(INGREDIENTS, "3.25"))).toEqual([
      "3.25% Milk",
      "Whole Milk",
    ]);
  });

  it("ranks a match at a word's start above one inside a word", () => {
    const list: PickerIngredient[] = [
      { name: "Buttermilk" },
      { name: "Milk Fat" },
      { name: "Oat Milk" },
    ];
    expect(names(matchPickerIngredients(list, "milk"))).toEqual([
      "Milk Fat",
      "Oat Milk",
      "Buttermilk",
    ]);
  });

  it("matches a category, after every name match", () => {
    expect(names(matchPickerIngredients(INGREDIENTS, "sweet"))).toEqual(["Sucrose"]);
    expect(names(matchPickerIngredients(INGREDIENTS, "dairy"))).toEqual([
      "2% Milk",
      "3.25% Milk",
      "Skim Milk Powder",
      "Whole Milk",
      "Whole Milk Powder",
    ]);
  });

  it("ignores case and surrounding spaces, and finds nothing for a query no name holds", () => {
    expect(names(matchPickerIngredients(INGREDIENTS, "  SUCROSE "))).toEqual(["Sucrose"]);
    expect(matchPickerIngredients(INGREDIENTS, "zzz")).toEqual([]);
  });
});

describe("makePickerIngredients", () => {
  const resources = makeWasmResourcesFromEmbeddedData();
  const bridge = resources.wasmBridge;

  it("describes each built-in by its category, sorted by name", () => {
    const list = makePickerIngredients(["Whole Milk", "Sucrose"], new Set(), bridge);
    expect(list).toEqual([
      { name: "Sucrose", category: Category.Sweetener },
      { name: "Whole Milk", category: Category.Dairy, aliasFor: "3.25% Milk" },
    ]);
  });

  it("gives an alias the category of the ingredient it stands for", () => {
    const alias = allSpecEntries.find(isSpecEntryAlias)!;
    const target = allSpecEntries.find(
      (entry) => !isSpecEntryAlias(entry) && entry.name === alias.for,
    )!;

    const [ingredient] = makePickerIngredients([alias.alias], new Set(), bridge);
    expect(ingredient).toMatchObject({ aliasFor: alias.for });
    expect(ingredient.category).toBe(isSpecEntryAlias(target) ? undefined : target.category);
  });

  it("marks the user's own ingredients, even one named as a built-in", () => {
    const [ingredient] = makePickerIngredients(["Whole Milk"], new Set(["Whole Milk"]), bridge);
    expect(ingredient).toEqual({ name: "Whole Milk", category: Category.Dairy, userDefined: true });
  });

  it("covers every ingredient the bridge knows", () => {
    const all = bridge.get_all_ingredient_names();
    const list = makePickerIngredients(all, new Set(), bridge);
    expect(list).toHaveLength(all.length);
    expect(list.every(({ category }) => category !== undefined)).toBe(true);
  });
});

describe("useRecentIngredients", () => {
  beforeEach(() => localStorage.clear());

  it("keeps picks newest first, without repeats, up to its limit", () => {
    const { result } = renderHook(() => useRecentIngredients());

    act(() => result.current[1]("Sucrose"));
    act(() => result.current[1]("Whole Milk"));
    act(() => result.current[1]("Sucrose"));
    expect(result.current[0]).toEqual(["Sucrose", "Whole Milk"]);

    for (let i = 0; i < RECENT_INGREDIENTS_MAX + 2; i++) {
      act(() => result.current[1](`Ingredient ${i}`));
    }
    expect(result.current[0]).toHaveLength(RECENT_INGREDIENTS_MAX);
    expect(result.current[0][0]).toBe(`Ingredient ${RECENT_INGREDIENTS_MAX + 1}`);
  });

  it("shares picks with the next picker, through localStorage", () => {
    const first = renderHook(() => useRecentIngredients());
    act(() => first.result.current[1]("Dextrose"));

    const second = renderHook(() => useRecentIngredients());
    expect(second.result.current[0]).toEqual(["Dextrose"]);
  });
});

describe("IngredientPicker", () => {
  afterEach(() => cleanup());

  /** Render the picker over {@link INGREDIENTS}, recording what it picks */
  function renderPicker(recent: string[] = [], inRecipe: string[] = []) {
    const picked: string[] = [];
    render(
      <IngredientPicker
        ingredients={INGREDIENTS}
        recent={recent}
        inRecipe={new Set(inRecipe)}
        onPick={(name) => picked.push(name)}
        placeholder="Add an ingredient…"
      />,
    );
    return picked;
  }

  const optionNames = () =>
    screen.getAllByTestId("ingredient-picker-option").map((option) => option.textContent);

  it("focuses its search, and lists recent picks first, then the rest", () => {
    renderPicker(["Sucrose", "Not An Ingredient"]);

    expect(screen.getByLabelText("Add an ingredient…")).toHaveFocus();
    expect(screen.getByText("Recent, then all")).toBeInTheDocument();
    const options = screen.getAllByTestId("ingredient-picker-option");
    expect(options).toHaveLength(INGREDIENTS.length);
    expect(options[0]).toHaveTextContent("Sucrose");
  });

  it("tags an ingredient already in the recipe", () => {
    renderPicker([], ["Whole Milk"]);
    const milk = screen
      .getAllByTestId("ingredient-picker-option")
      .find((option) => option.textContent?.startsWith("Whole Milk"));
    expect(milk).toHaveTextContent("in recipe");
  });

  it("picks the first match with Enter", async () => {
    const user = userEvent.setup();
    const picked = renderPicker();

    await user.type(screen.getByLabelText("Add an ingredient…"), "whole milk");
    expect(screen.getByText("Matches")).toBeInTheDocument();
    expect(optionNames()[0]).toMatch(/^Whole Milk/);

    await user.keyboard("{Enter}");
    expect(picked).toEqual(["Whole Milk"]);
  });

  it("picks the option moved to with the arrow keys", async () => {
    const user = userEvent.setup();
    const picked = renderPicker();

    await user.type(screen.getByLabelText("Add an ingredient…"), "whole milk");
    await user.keyboard("{ArrowDown}{Enter}");
    expect(picked).toEqual(["Whole Milk Powder"]);
  });

  it("says so when nothing matches", async () => {
    const user = userEvent.setup();
    renderPicker();

    await user.type(screen.getByLabelText("Add an ingredient…"), "zzz");
    expect(screen.queryAllByTestId("ingredient-picker-option")).toHaveLength(0);
    expect(screen.getByText(/No ingredients match/)).toBeInTheDocument();
  });
});
