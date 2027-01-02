import "@testing-library/jest-dom/vitest";

import { renderToString } from "react-dom/server";
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, within } from "@testing-library/react";

import { allSpecEntries, specEntryName } from "@workspace/sci-cream";

import { IngredientShareViewer } from "./ingredient-share-viewer";

afterEach(() => cleanup());

/** The built-in entry named `name`. */
function builtIn(name: string) {
  const entry = allSpecEntries.find((e) => specEntryName(e) === name);
  if (entry === undefined) throw new Error(`No built-in ingredient "${name}"`);
  return entry;
}

const COCOA_POWDER = builtIn("Cocoa Powder, 10/12% Fat");

describe("IngredientShareViewer", () => {
  it("holds the ingredient and its composition in its server render", () => {
    const html = renderToString(<IngredientShareViewer builtIn={COCOA_POWDER} />);

    expect(html).toContain("Cocoa Powder, 10/12% Fat");
    expect(html).toContain(">Cocoa Butter</td>");
    expect(html).toContain("<dt>Cocoa butter</dt>");
    expect(html).not.toContain("No composition available.");
  });

  it("shows the ingredient, with its category and tag, and Share", () => {
    render(<IngredientShareViewer builtIn={COCOA_POWDER} />);

    const heading = screen.getByRole("heading", { name: "Cocoa Powder, 10/12% Fat" });
    const header = heading.parentElement!;
    expect(heading).toBeVisible();
    expect(within(header).getByText("Chocolate")).toBeVisible();
    expect(within(header).getByText("built-in")).toBeVisible();
    expect(within(header).queryByText("Alias")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Share ingredient" })).toBeVisible();
  });

  it("shows its spec, its composition, and its notes", () => {
    render(<IngredientShareViewer builtIn={COCOA_POWDER} />);

    expect(screen.getByTestId("spec-list")).toHaveTextContent("Cocoa butter");
    const composition = screen.getByTestId("ingredient-composition-frame");
    expect(within(composition).getByTestId("panel-title")).toHaveTextContent("Composition");
    expect(screen.getByText(/a typical grade used in commercial products/)).toBeVisible();
  });

  it("shows what 100 g of it is made of", () => {
    render(<IngredientShareViewer builtIn={COCOA_POWDER} />);

    const parts = screen.getByRole("img", { name: /^Per 100 g: Cocoa solids/ });
    expect(parts).toBeVisible();
  });

  it("shows its data file's intro, collapsed", () => {
    render(<IngredientShareViewer builtIn={COCOA_POWDER} />);

    const intro = screen.getByText("About Chocolates").closest("details");
    expect(intro).toBeInTheDocument();
    expect(intro).not.toHaveAttribute("open");
  });

  it("links back to the ingredient search", () => {
    render(<IngredientShareViewer builtIn={COCOA_POWDER} />);

    expect(screen.getByRole("link", { name: "All ingredients" })).toHaveAttribute(
      "href",
      "/ingredients",
    );
  });

  it("shows an alias with its target's category, and its composition", () => {
    render(<IngredientShareViewer builtIn={builtIn("Whole Milk")} />);

    const header = screen.getByRole("heading", { name: "Whole Milk" }).parentElement!;
    expect(within(header).getByText("Alias")).toBeVisible();
    expect(within(header).getByText("Dairy")).toBeVisible();
    expect(screen.getAllByTestId("panel-title").map((title) => title.textContent)).toEqual([
      "Specification",
      "Composition",
    ]);
  });

  // Under jsdom's viewport, which reads as a phone
  describe("tabs on a phone", () => {
    it("opens on the spec, with the composition and the comments in tabs", () => {
      render(<IngredientShareViewer builtIn={COCOA_POWDER} />);

      expect(screen.getByRole("tab", { selected: true })).toHaveTextContent("Specification");
      fireEvent.click(screen.getByRole("tab", { name: "Comments" }));
      const comments = within(screen.getByRole("tabpanel", { name: "Comments" }));
      expect(comments.getByText("About Chocolates")).toBeInTheDocument();
      expect(comments.getByText(/a typical grade used in commercial/)).toBeInTheDocument();
    });

    it("grays out the comments when the ingredient has none", () => {
      render(<IngredientShareViewer builtIn={builtIn("3.25% Milk")} />);
      expect(screen.getByRole("tab", { name: "Comments" })).toBeDisabled();
    });
  });
});
