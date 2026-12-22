import "@testing-library/jest-dom/vitest";

import type { ComponentProps, ReactElement } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";

// Loads the editor's chunk up front, so no test's `findBy` timeout has to cover its import
import "@/app/_elements/markdown-editor";
import {
  DeleteAction,
  DetailPanelHeader,
  EditableComments,
  EditVersionDetailsAction,
  LoadAction,
} from "@/app/_components/detail-panel";
import { EntitySource } from "@/app/_components/entity-search";

afterEach(() => cleanup());

// ---------------------------------------------------------------------------
// DetailPanelHeader
// ---------------------------------------------------------------------------

describe("DetailPanelHeader", () => {
  it("renders the title as a heading", () => {
    render(<DetailPanelHeader title="My Thing" source={EntitySource.Embedded} />);
    expect(screen.getByRole("heading", { name: "My Thing" })).toBeInTheDocument();
  });

  it("shows the 'built-in' source tag for Embedded entries", () => {
    render(<DetailPanelHeader title="X" source={EntitySource.Embedded} />);
    expect(screen.getByText("built-in")).toBeInTheDocument();
  });

  it("shows the 'saved' source tag for Saved entries", () => {
    render(<DetailPanelHeader title="X" source={EntitySource.Saved} />);
    expect(screen.getByText("saved")).toBeInTheDocument();
  });

  it("renders meta content next to the source tag", () => {
    render(
      <DetailPanelHeader
        title="X"
        source={EntitySource.Embedded}
        meta={<span data-testid="meta">extra</span>}
      />,
    );
    expect(screen.getByTestId("meta")).toHaveTextContent("extra");
  });

  it("renders children as right-side action content", () => {
    render(
      <DetailPanelHeader title="X" source={EntitySource.Embedded}>
        <button data-testid="action">Do thing</button>
      </DetailPanelHeader>,
    );
    expect(screen.getByTestId("action")).toBeInTheDocument();
  });

  it("does not render the actions container when no children are passed", () => {
    render(<DetailPanelHeader title="X" source={EntitySource.Embedded} />);
    expect(screen.queryByTestId("detail-panel-actions")).toBeNull();
  });

  it("wraps its actions below the title, flush right, rather than over the title", () => {
    render(
      <DetailPanelHeader title="X" source={EntitySource.Embedded}>
        <button>A</button>
      </DetailPanelHeader>,
    );
    const actions = screen.getByTestId("detail-panel-actions");
    expect(actions.parentElement).toHaveClass("flex-wrap");
    expect(actions).toHaveClass("flex-wrap", "min-w-0", "ml-auto", "justify-end");
    expect(actions).not.toHaveClass("shrink-0");
  });
});

// ---------------------------------------------------------------------------
// LoadAction
// ---------------------------------------------------------------------------

describe("LoadAction", () => {
  beforeEach(() => vi.clearAllMocks());

  it("renders a group named by its label, led by the label", () => {
    render(<LoadAction onLoad={vi.fn()} slots={[0, 1]} />);
    const group = screen.getByRole("group", { name: "Load into" });
    expect(group).toHaveTextContent(/^Load into/);
  });

  it("uses a custom label for the group and its buttons", () => {
    render(<LoadAction onLoad={vi.fn()} slots={[0]} label="Open as" />);
    expect(screen.getByRole("group", { name: "Open as" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open as 0" })).toBeInTheDocument();
  });

  it("shows a button per slot, named in full and showing a short name", () => {
    const labels = ["Recipe", "Ref A", "Ref B"];
    render(<LoadAction onLoad={vi.fn()} slots={[0, 1, 2]} slotLabel={(s) => labels[s]} />);
    const buttons = screen.getAllByRole("button");
    expect(buttons.map((b) => b.getAttribute("aria-label"))).toEqual([
      "Load into Recipe",
      "Load into Ref A",
      "Load into Ref B",
    ]);
    expect(buttons.map((b) => b.textContent)).toEqual(["Recipe", "A", "B"]);
  });

  it("marks each button with its slot's mark", () => {
    render(<LoadAction onLoad={vi.fn()} slots={[0, 1, 2]} />);
    const marks = screen
      .getAllByRole("button")
      .map((b) => b.querySelector("[aria-hidden] > span")?.className ?? "");
    expect(marks[0]).toContain("bg-current");
    expect(marks[1]).toContain("border-2 border-current");
    expect(marks[2]).toContain("border-dashed");
  });

  it("falls back to the numeric slot value when slotLabel is not provided", () => {
    render(<LoadAction onLoad={vi.fn()} slots={[0, 1]} />);
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual(["0", "1"]);
  });

  it("loads straight into the slot of the button pressed", () => {
    const onLoad = vi.fn();
    render(<LoadAction onLoad={onLoad} slots={[3, 4]} />);
    fireEvent.click(screen.getByRole("button", { name: "Load into 4" }));
    expect(onLoad).toHaveBeenCalledTimes(1);
    expect(onLoad).toHaveBeenCalledWith(4);
  });

  it("shows one button for slot 0 when no slots are provided", () => {
    const onLoad = vi.fn();
    render(<LoadAction onLoad={onLoad} />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Load into 0" }));
    expect(onLoad).toHaveBeenCalledWith(0);
  });

  it("keeps nothing in storage", () => {
    localStorage.clear();
    render(<LoadAction onLoad={vi.fn()} slots={[0, 1, 2]} />);
    fireEvent.click(screen.getByRole("button", { name: "Load into 2" }));
    expect(localStorage).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// DeleteAction
// ---------------------------------------------------------------------------

describe("DeleteAction", () => {
  beforeEach(() => vi.clearAllMocks());

  it("renders a button with the default 'Delete' aria-label", () => {
    render(<DeleteAction onDelete={vi.fn()} confirmText="?" />);
    expect(screen.getByLabelText("Delete")).toBeInTheDocument();
  });

  it("uses a custom label when provided", () => {
    render(<DeleteAction onDelete={vi.fn()} confirmText="?" label="Nuke it" />);
    expect(screen.getByLabelText("Nuke it")).toBeInTheDocument();
  });

  it("calls window.confirm with confirmText before invoking onDelete", () => {
    const onDelete = vi.fn();
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<DeleteAction onDelete={onDelete} confirmText="Really delete X?" />);
    fireEvent.click(screen.getByLabelText("Delete"));
    expect(confirmSpy).toHaveBeenCalledWith("Really delete X?");
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it("does not invoke onDelete when confirm returns false", () => {
    const onDelete = vi.fn();
    vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<DeleteAction onDelete={onDelete} confirmText="?" />);
    fireEvent.click(screen.getByLabelText("Delete"));
    expect(onDelete).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// EditableComments
// ---------------------------------------------------------------------------

describe("EditableComments", () => {
  /** A field root whose stored mode is source, where the tests read the textarea's text. */
  const SOURCE_KEY = "test-comments";

  /** Renders `EditableComments` in source mode, letting the stored mode be restored on mount. */
  const renderSource = async (
    props: Omit<ComponentProps<typeof EditableComments>, "persistKey">,
  ) => {
    const view = render(<EditableComments {...props} persistKey={SOURCE_KEY} />);
    await act(async () => {});
    return view;
  };

  /** Rerenders as {@link renderSource} renders, so a remount restores the stored mode too. */
  const rerenderSource = async (
    rerender: (ui: ReactElement) => void,
    props: Omit<ComponentProps<typeof EditableComments>, "persistKey">,
    key?: string,
  ) => {
    rerender(<EditableComments key={key} {...props} persistKey={SOURCE_KEY} />);
    await act(async () => {});
  };

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    localStorage.setItem(`${SOURCE_KEY}:mode`, JSON.stringify("source"));
  });

  it("seeds the textarea from initialValue", async () => {
    await renderSource({ initialValue: "hello", onSave: vi.fn() });
    const textarea = screen.getByLabelText<HTMLTextAreaElement>("Comments");
    expect(textarea.value).toBe("hello");
  });

  it("seeds the rich editor from initialValue", async () => {
    localStorage.clear();
    render(<EditableComments initialValue="**hello**" onSave={vi.fn()} />);
    const editor = await screen.findByRole("textbox", { name: "Comments" });
    await waitFor(() => expect(editor.querySelector("strong")).toHaveTextContent("hello"));
  });

  it("uses the provided ariaLabel", async () => {
    await renderSource({ initialValue: "", onSave: vi.fn(), ariaLabel: "Recipe comments" });
    expect(screen.getByLabelText("Recipe comments")).toBeInTheDocument();
  });

  it("uses the provided ariaLabel for the rich editor", async () => {
    localStorage.clear();
    render(<EditableComments initialValue="" onSave={vi.fn()} ariaLabel="Recipe comments" />);
    expect(await screen.findByRole("textbox", { name: "Recipe comments" })).toBeInTheDocument();
  });

  it("renders the placeholder when the textarea is empty", async () => {
    await renderSource({ initialValue: "", onSave: vi.fn(), placeholder: "Type here…" });
    expect(screen.getByPlaceholderText("Type here…")).toBeInTheDocument();
  });

  it("tracks edits locally and calls onSave with the latest value", async () => {
    const onSave = vi.fn();
    await renderSource({ initialValue: "", onSave });
    fireEvent.change(screen.getByLabelText("Comments"), { target: { value: "edited" } });
    fireEvent.click(screen.getByRole("button", { name: "Save comments" }));
    expect(onSave).toHaveBeenCalledWith("edited");
  });

  it("does not reseed the textarea when initialValue changes after mount (consumer must remount)", async () => {
    const { rerender } = await renderSource({ initialValue: "first", onSave: vi.fn() });
    fireEvent.change(screen.getByLabelText("Comments"), { target: { value: "edited" } });
    await rerenderSource(rerender, { initialValue: "second", onSave: vi.fn() });
    const textarea = screen.getByLabelText<HTMLTextAreaElement>("Comments");
    expect(textarea.value).toBe("edited");
  });

  it("seeds from the new initialValue when remounted via key change", async () => {
    const { rerender } = render(
      <EditableComments key="a" initialValue="first" onSave={vi.fn()} persistKey={SOURCE_KEY} />,
    );
    await act(async () => {});
    fireEvent.change(screen.getByLabelText("Comments"), { target: { value: "edited" } });
    await rerenderSource(rerender, { initialValue: "second", onSave: vi.fn() }, "b");
    const textarea = screen.getByLabelText<HTMLTextAreaElement>("Comments");
    expect(textarea.value).toBe("second");
  });

  it("defaults the box to min-h-20", async () => {
    await renderSource({ initialValue: "", onSave: vi.fn() });
    expect(screen.getByLabelText("Comments")).toHaveClass("min-h-20");
  });

  it("applies a custom boxClassName in place of the default", async () => {
    await renderSource({ initialValue: "", onSave: vi.fn(), boxClassName: "min-h-37" });
    const textarea = screen.getByLabelText("Comments");
    expect(textarea).toHaveClass("min-h-37");
    expect(textarea).not.toHaveClass("min-h-20");
  });

  it("applies the box's classes to the rich editor too", async () => {
    localStorage.clear();
    render(<EditableComments initialValue="" onSave={vi.fn()} boxClassName="min-h-37" />);
    const editor = await screen.findByRole("textbox", { name: "Comments" });
    expect(editor).toHaveClass("min-h-37");
    expect(editor).not.toHaveClass("min-h-20");
  });
});

// ---------------------------------------------------------------------------
// EditVersionDetailsAction
// ---------------------------------------------------------------------------

describe("EditVersionDetailsAction", () => {
  beforeEach(() => vi.clearAllMocks());

  /** Render with name/label seeded, then open the popup; overridable per test. */
  async function openPopup(props: Partial<ComponentProps<typeof EditVersionDetailsAction>> = {}) {
    const utils = render(
      <EditVersionDetailsAction
        initialName="3.1"
        initialLabel="first cut"
        onSave={vi.fn()}
        {...props}
      />,
    );
    fireEvent.click(screen.getByLabelText("Edit version details"));
    await screen.findByLabelText("Version name");
    return utils;
  }

  it("seeds the name and label fields from their initial values", async () => {
    await openPopup();
    expect(screen.getByLabelText<HTMLInputElement>("Version name").value).toBe("3.1");
    expect(screen.getByLabelText<HTMLInputElement>("Version label").value).toBe("first cut");
  });

  it("disables Save until a field changes, then calls onSave with just name and label", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    await openPopup({ onSave });
    const save = screen.getByRole("button", { name: "Save details" });
    expect(save).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Version label"), { target: { value: "final" } });
    expect(save).not.toBeDisabled();
    fireEvent.click(save);

    await waitFor(() => expect(onSave).toHaveBeenCalledWith({ name: "3.1", label: "final" }));
  });

  it("closes the popup after a successful save", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    await openPopup({ onSave });
    fireEvent.change(screen.getByLabelText("Version label"), { target: { value: "final" } });
    fireEvent.click(screen.getByRole("button", { name: "Save details" }));
    await waitFor(() => expect(screen.queryByLabelText("Version name")).not.toBeInTheDocument());
  });

  it("uses the injected validateName to flag the name and disable Save", async () => {
    await openPopup({ validateName: (v) => (v === "bad" ? "nope" : undefined) });
    const nameInput = screen.getByLabelText("Version name");
    fireEvent.change(nameInput, { target: { value: "bad" } });
    expect(nameInput).toHaveAttribute("aria-invalid", "true");
    expect(nameInput).toHaveAttribute("title", "nope");
    expect(screen.getByRole("button", { name: "Save details" })).toBeDisabled();
  });

  it("shows the version number as the name placeholder", async () => {
    await openPopup({ initialName: "", namePlaceholder: "7" });
    expect(screen.getByLabelText("Version name")).toHaveAttribute("placeholder", "7");
  });

  it("reseeds from the latest props each time the popup is reopened", async () => {
    const { rerender } = render(
      <EditVersionDetailsAction initialName="3.1" initialLabel="first cut" onSave={vi.fn()} />,
    );
    const trigger = screen.getByLabelText("Edit version details");
    fireEvent.click(trigger);
    await screen.findByLabelText("Version name");
    fireEvent.change(screen.getByLabelText("Version label"), { target: { value: "edited" } });

    // Close by clicking the trigger again (Headless UI toggles), then rerender with new version
    // data and reopen — the freshly mounted form should reflect the new props, not the edit.
    fireEvent.click(trigger);
    await waitFor(() => expect(screen.queryByLabelText("Version name")).not.toBeInTheDocument());

    rerender(
      <EditVersionDetailsAction initialName="4" initialLabel="second cut" onSave={vi.fn()} />,
    );
    fireEvent.click(screen.getByLabelText("Edit version details"));
    expect(await screen.findByLabelText("Version label")).toHaveValue("second cut");
  });
});
