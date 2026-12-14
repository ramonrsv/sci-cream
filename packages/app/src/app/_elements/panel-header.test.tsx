import "@testing-library/jest-dom/vitest";

import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";

import { PanelHeader } from "./panel-header";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("PanelHeader", () => {
  it("lines up the handle, the name and the status", () => {
    render(
      <PanelHeader title="Compare" toolbarPrefix={<span data-testid="handle" />}>
        <span data-testid="status">3 good</span>
      </PanelHeader>,
    );
    const line = screen.getByTestId("panel-header").firstElementChild!;
    expect(line).toHaveClass("toolbar");
    expect(
      Array.from(line.children, (child) => child.getAttribute("data-testid")).slice(0, 4),
    ).toEqual(["toolbar-spacer", "handle", "panel-title", "status"]);
    expect(screen.getByRole("heading", { name: "Compare" })).toBeInTheDocument();
    expect(screen.queryByTestId("panel-settings-button")).not.toBeInTheDocument();
    expect(screen.queryByTestId("panel-fold")).not.toBeInTheDocument();
  });

  it("insets its line's start only when no drag handle leads it", () => {
    render(<PanelHeader title="Properties" />);
    expect(screen.getByTestId("panel-header").firstElementChild).toHaveClass("pl-3");
    cleanup();
    render(<PanelHeader title="Properties" toolbarPrefix={<span data-testid="handle" />} />);
    expect(screen.getByTestId("panel-header").firstElementChild).not.toHaveClass("pl-3");
  });

  it("opens its settings from a gear right after the name, before the status and actions", () => {
    render(
      <PanelHeader
        title="Compare"
        toolbarPrefix={<span data-testid="handle" />}
        trailing={<span data-testid="action" />}
        settings={{ content: <p data-testid="content" /> }}
      >
        <span data-testid="status" />
      </PanelHeader>,
    );
    const line = screen.getByTestId("panel-header").firstElementChild!;
    const order = ["handle", "panel-title", "panel-settings-button", "status", "action"];
    const found = order.map((id) => screen.getByTestId(id));
    found.slice(1).forEach((el, i) => {
      expect(found[i].compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
    expect(line.lastElementChild).toHaveClass("ml-auto");
    expect(line.lastElementChild).toContainElement(screen.getByTestId("action"));
    expect(screen.queryByTestId("content")).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId("panel-settings-button"));
    expect(screen.getByTestId("content")).toBeInTheDocument();
  });

  it("holds its line at a toolbar select's height with a hidden, unreachable select", () => {
    render(<PanelHeader title="Compare" />);
    const spacer = screen.getByTestId("toolbar-spacer");
    expect(spacer).toHaveAttribute("aria-hidden", "true");
    expect(spacer).toHaveClass("invisible", "w-0", "overflow-hidden");
    expect(spacer.querySelector("select")).toHaveClass("my-1");
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("marks the gear when a setting differs from its default", () => {
    const { rerender } = render(<PanelHeader title="Compare" settings={{ content: null }} />);
    expect(screen.queryByTestId("panel-settings-changed")).not.toBeInTheDocument();
    expect(screen.getByTestId("panel-settings-button")).toHaveAccessibleName("Settings");
    rerender(<PanelHeader title="Compare" settings={{ content: null, changed: true }} />);
    expect(screen.getByTestId("panel-settings-changed")).toBeInTheDocument();
    expect(screen.getByTestId("panel-settings-button")).toHaveAccessibleName("Settings (changed)");
  });

  it("folds its fold block to its summary", () => {
    render(
      <PanelHeader
        title="Overview"
        fold={{ label: "Profile", summary: "Sorbet", content: <p data-testid="content" /> }}
      />,
    );
    expect(screen.getByTestId("content")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("panel-fold-toggle"));
    expect(screen.queryByTestId("content")).not.toBeInTheDocument();
    expect(screen.getByTestId("panel-fold-toggle")).toHaveTextContent("ProfileSorbet");
  });
});
