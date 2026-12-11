import "@testing-library/jest-dom/vitest";

import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";

import { Foldable } from "./foldable";

afterEach(() => {
  cleanup();
});

/** Render a profile fold, unfolded unless `defaultOpen` is false, returning its button */
function renderFoldable(defaultOpen?: boolean) {
  render(
    <Foldable label="Profile" summary="Gelato · White" defaultOpen={defaultOpen} testIdPrefix="f">
      <p data-testid="content">Controls</p>
    </Foldable>,
  );
  return screen.getByTestId("f-toggle");
}

describe("Foldable", () => {
  it("starts unfolded, showing the content and not the summary", () => {
    const toggle = renderFoldable();
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByTestId("content")).toBeInTheDocument();
    expect(toggle).not.toHaveTextContent("Gelato · White");
  });

  it("folds to its label and summary, and unfolds again", () => {
    const toggle = renderFoldable();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveTextContent("ProfileGelato · White");
    expect(screen.queryByTestId("content")).not.toBeInTheDocument();

    fireEvent.click(toggle);
    expect(screen.getByTestId("content")).toBeInTheDocument();
  });

  it("can start folded", () => {
    const toggle = renderFoldable(false);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByTestId("content")).not.toBeInTheDocument();
  });

  it("remembers being folded under its persist key", () => {
    render(
      <Foldable label="Profile" summary="Sorbet" persistKey="fold-test" testIdPrefix="p">
        <p>Controls</p>
      </Foldable>,
    );
    fireEvent.click(screen.getByTestId("p-toggle"));
    expect(localStorage.getItem("fold-test")).toBe("false");
    cleanup();

    render(
      <Foldable label="Profile" summary="Sorbet" persistKey="fold-test" testIdPrefix="p">
        <p>Controls</p>
      </Foldable>,
    );
    expect(screen.getByTestId("p-toggle")).toHaveAttribute("aria-expanded", "false");
    localStorage.clear();
  });
});
