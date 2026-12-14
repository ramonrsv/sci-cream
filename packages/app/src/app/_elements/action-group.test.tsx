import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, afterEach } from "vitest";
import { render, cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ActionGroup, ActionGroupButton, ActionGroupDivider } from "./action-group";

afterEach(() => {
  cleanup();
});

describe("ActionGroup", () => {
  it("renders a named group holding its buttons", () => {
    render(
      <ActionGroup ariaLabel="Fill targets from" testId="fill" className="ml-1">
        <ActionGroupButton title="From A" onClick={() => {}} testId="a">
          A
        </ActionGroupButton>
        <ActionGroupButton title="From B" onClick={() => {}} testId="b">
          B
        </ActionGroupButton>
      </ActionGroup>,
    );
    const group = screen.getByRole("group", { name: "Fill targets from" });
    expect(group).toHaveAttribute("data-testid", "fill");
    expect(group).toHaveClass("ml-1");
    expect(screen.getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual([
      "From A",
      "From B",
    ]);
  });

  it("leads with its icon and label, hidden from readers", () => {
    render(
      <ActionGroup ariaLabel="Fill targets from" icon={<svg data-testid="icon" />} label="Fill">
        <ActionGroupButton title="From A" onClick={() => {}}>
          A
        </ActionGroupButton>
      </ActionGroup>,
    );
    const lead = screen.getByTestId("icon").parentElement!;
    expect(lead).toHaveAttribute("aria-hidden", "true");
    expect(lead).toHaveTextContent("Fill");
    expect(lead.parentElement!.firstElementChild).toBe(lead);
  });

  it("draws no lead without an icon or label", () => {
    render(
      <ActionGroup ariaLabel="Actions" testId="g">
        <ActionGroupButton title="Go" onClick={() => {}}>
          Go
        </ActionGroupButton>
      </ActionGroup>,
    );
    expect(screen.getByTestId("g").firstElementChild!.tagName).toBe("BUTTON");
  });

  it("sinks its tray by default, buttons hovering to the surface", () => {
    render(
      <ActionGroup ariaLabel="Actions" testId="g">
        <ActionGroupButton title="Go" onClick={() => {}}>
          Go
        </ActionGroupButton>
      </ActionGroup>,
    );
    expect(screen.getByTestId("g")).toHaveClass("bg-page", "rounded-lg");
    expect(screen.getByTestId("g")).toHaveAttribute("data-surface", "sunken");
    expect(screen.getByRole("button")).toHaveClass("hover:bg-surface");
  });

  it("raises its tray off a page, buttons hovering to the page", () => {
    render(
      <ActionGroup ariaLabel="Actions" surface="raised" testId="g">
        <ActionGroupButton title="Go" onClick={() => {}}>
          Go
        </ActionGroupButton>
      </ActionGroup>,
    );
    expect(screen.getByTestId("g")).toHaveClass("bg-surface", "rounded-xl");
    expect(screen.getByTestId("g")).not.toHaveClass("bg-page");
    expect(screen.getByTestId("g")).toHaveAttribute("data-surface", "raised");
    expect(screen.getByRole("button")).toHaveClass("in-data-[surface=raised]:hover:bg-page");
  });

  it("draws a divider hidden from readers", () => {
    render(
      <ActionGroup ariaLabel="Actions" testId="g">
        <ActionGroupDivider />
      </ActionGroup>,
    );
    expect(screen.getByTestId("g").firstElementChild).toHaveAttribute("aria-hidden", "true");
  });
});

describe("ActionGroupButton", () => {
  it("acts on click, named and titled by its title", async () => {
    const onClick = vi.fn();
    render(
      <ActionGroupButton title="Fill from A" onClick={onClick} testId="a">
        A
      </ActionGroupButton>,
    );
    const button = screen.getByRole("button", { name: "Fill from A" });
    expect(button).toHaveAttribute("title", "Fill from A");
    expect(button).toHaveAttribute("type", "button");
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("does nothing while disabled", async () => {
    const onClick = vi.fn();
    render(
      <ActionGroupButton title="Fill" onClick={onClick} disabled>
        A
      </ActionGroupButton>,
    );
    const button = screen.getByRole("button", { name: "Fill" });
    expect(button).toBeDisabled();
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("draws a mark before its content, hidden from readers", () => {
    render(
      <ActionGroupButton title="Fill" onClick={() => {}} mark={<span data-testid="mark" />}>
        A
      </ActionGroupButton>,
    );
    const wrapper = screen.getByTestId("mark").parentElement!;
    expect(wrapper).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("button").firstElementChild).toBe(wrapper);
  });

  it("uses primary text by default and secondary text when asked", () => {
    const { rerender } = render(
      <ActionGroupButton title="Fill" onClick={() => {}}>
        A
      </ActionGroupButton>,
    );
    expect(screen.getByRole("button")).toHaveClass("text-txt-prim");
    rerender(
      <ActionGroupButton title="Fill" onClick={() => {}} tone="secondary">
        A
      </ActionGroupButton>,
    );
    expect(screen.getByRole("button")).toHaveClass("text-txt-sec");
    expect(screen.getByRole("button")).not.toHaveClass("text-txt-prim");
  });
});
