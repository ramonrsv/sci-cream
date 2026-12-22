import "@testing-library/jest-dom/vitest";

import { useState } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, act, fireEvent, waitFor } from "@testing-library/react";

// Loads the editor's chunk up front, so no test's `findBy` timeout has to cover its import
import "@/app/_elements/markdown-editor";
import { Markdown, MarkdownField } from "@/app/_elements/markdown";

describe("MarkdownField mode persistence", () => {
  const KEY = "test-field";

  /** Renders the field and lets the mount effect that restores the stored mode run. */
  const renderField = async (persistKey?: string) => {
    const view = render(<MarkdownField value="body" onChange={() => {}} persistKey={persistKey} />);
    await act(async () => {});
    return view;
  };

  const sourceToggle = () => screen.getByRole("button", { name: "Markdown source" });

  const toggleSource = async () => {
    fireEvent.click(sourceToggle());
    await act(async () => {});
  };

  beforeEach(() => localStorage.clear());
  afterEach(() => cleanup());

  it("defaults to rich mode", async () => {
    await renderField(KEY);
    expect(sourceToggle()).toHaveAttribute("aria-pressed", "false");
    expect(await screen.findByRole("textbox", { name: "Comments" })).toHaveAttribute(
      "contenteditable",
      "true",
    );
  });

  it("persists source mode under <persistKey>:mode", async () => {
    await renderField(KEY);
    await toggleSource();
    expect(localStorage.getItem(`${KEY}:mode`)).toBe(JSON.stringify("source"));
  });

  it("restores a stored mode on mount", async () => {
    localStorage.setItem(`${KEY}:mode`, JSON.stringify("source"));
    await renderField(KEY);
    expect(sourceToggle()).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("Comments")).toHaveValue("body");
  });

  it("falls back to rich when the stored mode is not a valid mode", async () => {
    // The Write/Preview tabs' old values, as `:tab`'s, or under `:mode`, mean nothing now
    localStorage.setItem(`${KEY}:mode`, JSON.stringify("write"));
    localStorage.setItem(`${KEY}:tab`, JSON.stringify("write"));
    await renderField(KEY);
    expect(sourceToggle()).toHaveAttribute("aria-pressed", "false");
  });

  it("keeps each persistKey's mode independent", async () => {
    await renderField(KEY);
    await toggleSource();
    cleanup();

    await renderField("other-field");
    expect(sourceToggle()).toHaveAttribute("aria-pressed", "false");
    expect(localStorage.getItem(`${KEY}:mode`)).toBe(JSON.stringify("source"));
  });

  it("does not touch storage when persistKey is undefined", async () => {
    await renderField();
    await toggleSource();
    expect(sourceToggle()).toHaveAttribute("aria-pressed", "true");
    expect(localStorage.length).toBe(0);
  });
});

describe("MarkdownField rich mode", () => {
  /** Renders a rich field seeded with `value`, resolving once its editor is up. */
  const renderRich = async (value: string, onChange = vi.fn()) => {
    render(<MarkdownField value={value} onChange={onChange} />);
    const editor = await screen.findByRole("textbox", { name: "Comments" });
    // The toolbar enables once the editor hands it its commands
    await waitFor(() => expect(screen.getByRole("button", { name: "Bold" })).toBeEnabled());
    return { editor, onChange };
  };

  /** Presses `key` in the editor with Ctrl, ProseMirror's `Mod` off a Mac. */
  const pressMod = (editor: HTMLElement, key: string, shiftKey = false) =>
    act(() => {
      fireEvent.keyDown(editor, { key, ctrlKey: true, shiftKey });
    });

  const press = (name: string) =>
    act(() => {
      fireEvent.click(screen.getByRole("button", { name }));
    });

  /** The note's last markdown, as the field's parent would hold it. */
  const lastValue = (onChange: ReturnType<typeof vi.fn>) =>
    onChange.mock.lastCall?.[0] as string | undefined;

  afterEach(() => cleanup());

  it("renders seeded markdown formatted", async () => {
    const { editor } = await renderRich("**bold** and _italic_");
    expect(editor.querySelector("strong")).toHaveTextContent("bold");
    expect(editor.querySelector("em")).toHaveTextContent("italic");
  });

  it("does not call onChange on mount", async () => {
    const { onChange } = await renderRich("Seeded *note* with\n\n* a list");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("reloads the editor with a value it didn't write, such as a loaded note", async () => {
    const onChange = vi.fn();
    const { rerender } = render(<MarkdownField value="" onChange={onChange} />);
    await screen.findByRole("textbox", { name: "Comments" });

    rerender(<MarkdownField value="Loaded **note**" onChange={onChange} />);
    await waitFor(() =>
      expect(
        screen.getByRole("textbox", { name: "Comments" }).querySelector("strong"),
      ).toHaveTextContent("note"),
    );
    expect(onChange).not.toHaveBeenCalled();
  });

  it("keeps the editor it has while its own edits come back as the value", async () => {
    /** A parent holding the value, as callers do. */
    function Parent() {
      const [value, setValue] = useState("word");
      return <MarkdownField value={value} onChange={setValue} />;
    }
    render(<Parent />);
    const editor = await screen.findByRole("textbox", { name: "Comments" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Bold" })).toBeEnabled());

    pressMod(editor, "a");
    press("Bold");
    expect(screen.getByRole("textbox", { name: "Comments" })).toBe(editor);
    expect(editor.querySelector("strong")).toHaveTextContent("word");
  });

  it.each([
    ["Bold", "**word**"],
    ["Italic", "_word_"],
    ["Inline code", "`word`"],
    ["Bullet list", "- word"],
    ["Numbered list", "1. word"],
    ["Quote", "> word"],
  ])("formats the selection with %s", async (button, expected) => {
    const { editor, onChange } = await renderRich("word");
    pressMod(editor, "a");
    press(button);
    expect(lastValue(onChange)).toBe(expected);
  });

  it("turns a format off where it is on", async () => {
    const { editor, onChange } = await renderRich("**word**");
    pressMod(editor, "a");
    press("Bold");
    expect(lastValue(onChange)).toBe("word");
  });

  it("presses the buttons of the formats at the selection", async () => {
    // The editor opens with its cursor at the start, in the quote's bold text
    await renderRich("> **word**");
    const pressed = (name: string) => screen.getByRole("button", { name });
    expect(pressed("Bold")).toHaveAttribute("aria-pressed", "true");
    expect(pressed("Quote")).toHaveAttribute("aria-pressed", "true");
    expect(pressed("Italic")).toHaveAttribute("aria-pressed", "false");
    expect(pressed("Bullet list")).toHaveAttribute("aria-pressed", "false");
    expect(pressed("Link")).toHaveAttribute("aria-pressed", "false");

    // Bold off at the cursor turns it off for what's typed next, which the button follows
    press("Bold");
    expect(pressed("Bold")).toHaveAttribute("aria-pressed", "false");
  });

  it("emits an empty string for an empty document", async () => {
    const { editor, onChange } = await renderRich("Some text");
    pressMod(editor, "a");
    act(() => {
      fireEvent.keyDown(editor, { key: "Backspace" });
    });
    expect(lastValue(onChange)).toBe("");
  });

  it("shows the placeholder only while the document is empty", async () => {
    const { editor } = await renderRich("");
    expect(editor).toHaveClass("is-empty");
    expect(editor).toHaveAttribute("data-placeholder", "Add comments…");
  });

  it("links the selection through the link popup", async () => {
    const { editor, onChange } = await renderRich("site");
    pressMod(editor, "a");
    press("Link");
    const input = await screen.findByRole("textbox", { name: "Link URL" });
    fireEvent.change(input, { target: { value: "https://example.com" } });
    press("Apply");
    expect(lastValue(onChange)).toBe("[site](https://example.com)");
  });

  it("removes a link, keeping its text", async () => {
    const { editor, onChange } = await renderRich("[site](https://example.com)");
    pressMod(editor, "a");
    press("Link");
    expect(await screen.findByRole("textbox", { name: "Link URL" })).toHaveValue(
      "https://example.com",
    );
    press("Remove");
    expect(lastValue(onChange)).toBe("site");
  });

  it("keeps a note's footnotes, table, and task list through rich mode", async () => {
    const note = [
      "Sweet (Raphaelson, 2019)[^1].",
      "",
      "| Ingredient | Grams |",
      "| ---------- | ----- |",
      "| Sugar      | 100   |",
      "",
      "- [ ] Age overnight",
      "- [x] Churn",
      "",
      "[^1]: Sugar.",
    ].join("\n");
    const { editor, onChange } = await renderRich(note);
    // An edit and its undo leave the document as seeded, so the last emit is its round trip
    pressMod(editor, "a");
    press("Bold");
    pressMod(editor, "z");
    const roundTrip = lastValue(onChange);
    expect(roundTrip).toContain("(Raphaelson, 2019)[^1]");
    expect(roundTrip).toContain("[^1]: Sugar.");
    expect(roundTrip).toMatch(/\| Ingredient \| Grams \|/);
    expect(roundTrip).toMatch(/\| Sugar +\| 100 +\|/);
    expect(roundTrip).toContain("- [ ] Age overnight");
    expect(roundTrip).toContain("- [x] Churn");
  });

  it("shows the editor's markdown in source mode, and loads the source back into the editor", async () => {
    let value = "word";
    const onChange = vi.fn((next: string) => (value = next));
    const { rerender } = render(<MarkdownField value={value} onChange={onChange} />);
    const editor = await screen.findByRole("textbox", { name: "Comments" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Bold" })).toBeEnabled());
    pressMod(editor, "a");
    press("Bold");
    rerender(<MarkdownField value={value} onChange={onChange} />);

    press("Markdown source");
    const textarea = screen.getByLabelText("Comments");
    expect(textarea).toHaveValue("**word**");
    expect(screen.getByRole("button", { name: "Bold" })).toBeDisabled();

    fireEvent.change(textarea, { target: { value: "_changed_" } });
    rerender(<MarkdownField value={value} onChange={onChange} />);
    press("Markdown source");
    const reloaded = await screen.findByRole("textbox", { name: "Comments" });
    await waitFor(() => expect(reloaded.querySelector("em")).toHaveTextContent("changed"));
  });
});

describe("MarkdownField while its editor loads", () => {
  const FORMAT_BUTTONS = [
    "Bold",
    "Italic",
    "Inline code",
    "Link",
    "Bullet list",
    "Numbered list",
    "Quote",
  ];

  afterEach(() => {
    cleanup();
    vi.doUnmock("@/app/_elements/markdown-editor");
    vi.resetModules();
  });

  it("enables the formatting buttons only once the editor is up", async () => {
    // A fresh field, which hasn't loaded its editor yet, and an import that waits for `release`
    vi.resetModules();
    const editorModule = await vi.importActual("@/app/_elements/markdown-editor");
    const { promise: released, resolve: release } = Promise.withResolvers<void>();
    const importEditor = vi.fn(async () => {
      await released;
      return editorModule;
    });
    vi.doMock("@/app/_elements/markdown-editor", importEditor);
    const { MarkdownField: FreshField } = await import("@/app/_elements/markdown");

    render(<FreshField value="body" onChange={() => {}} />);
    await waitFor(() => expect(importEditor).toHaveBeenCalled());
    expect(screen.queryByRole("textbox", { name: "Comments" })).not.toBeInTheDocument();
    for (const name of FORMAT_BUTTONS) {
      expect(screen.getByRole("button", { name })).toBeDisabled();
    }

    release();
    expect(await screen.findByRole("textbox", { name: "Comments" })).toHaveTextContent("body");
    await waitFor(() => {
      for (const name of FORMAT_BUTTONS) {
        expect(screen.getByRole("button", { name })).toBeEnabled();
      }
    });
  });
});

describe("Markdown links", () => {
  afterEach(() => cleanup());

  it("marks an external link as untrusted user content and opens it in a new tab", () => {
    render(<Markdown text="[out](https://example.com/page)" />);

    const link = screen.getByRole("link", { name: "out" });
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer ugc nofollow");
  });

  it("opens a link into the API docs in place, as the app frames them", () => {
    render(
      <Markdown text="[`Sugars`](/rustdoc/sci_cream/composition/sugars/struct.Sugars.html)" />,
    );

    const link = screen.getByRole("link", { name: "Sugars" });
    expect(link).toHaveAttribute(
      "href",
      "/rustdoc/sci_cream/composition/sugars/struct.Sugars.html",
    );
    expect(link).not.toHaveAttribute("target");
  });

  it("leaves an internal link alone, so in-app navigation is unaffected", () => {
    render(<Markdown text="[docs](/docs/overview)" />);

    const link = screen.getByRole("link", { name: "docs" });
    expect(link).not.toHaveAttribute("target");
    expect(link).not.toHaveAttribute("rel");
  });

  // The Reference is the app's own, unlike the hosted rustdoc that notes linked to before it
  it("opens a link into the Reference in place, anchor and all", () => {
    render(<Markdown text="[POD](/docs/reference/sweeteners#pod)" />);

    const link = screen.getByRole("link", { name: "POD" });
    expect(link).toHaveAttribute("href", "/docs/reference/sweeteners#pod");
    expect(link).not.toHaveAttribute("target");
  });

  it("opens a link to a built-in entry in place, as it is a route of the app", () => {
    render(<Markdown text="[Whole Milk](/ingredients/whole-milk)" />);

    const link = screen.getByRole("link", { name: "Whole Milk" });
    expect(link).toHaveAttribute("href", "/ingredients/whole-milk");
    expect(link).not.toHaveAttribute("target");
  });

  it("opens a link to the app in a new tab, from where the page can't be left", () => {
    render(
      <Markdown
        text="[POD](/docs/reference/sweeteners#pod) and [out](https://example.com)"
        appLinksInNewTab
      />,
    );

    const inApp = screen.getByRole("link", { name: "POD" });
    expect(inApp).toHaveAttribute("href", "/docs/reference/sweeteners#pod");
    expect(inApp).toHaveAttribute("target", "_blank");
    expect(inApp).toHaveAttribute("rel", "noopener noreferrer");

    // An outbound link is as untrusted as ever
    expect(screen.getByRole("link", { name: "out" })).toHaveAttribute(
      "rel",
      "noopener noreferrer ugc nofollow",
    );
  });
});

describe("Markdown footnotes", () => {
  const TEXT = "Sweet[^1].\n\n[^1]: Sugar.";

  afterEach(() => cleanup());

  it("links a footnote back to its citation", () => {
    render(<Markdown text={TEXT} />);

    const back = screen.getByRole("link", { name: "Back to reference 1" });
    expect(back).toHaveAttribute("href", `#${screen.getByRole("link", { name: "1" }).id}`);
  });

  it("describes a citation by the footnotes' heading", () => {
    render(<Markdown text={TEXT} />);

    expect(screen.getByRole("link", { name: "1" })).toHaveAccessibleDescription("Footnotes");
  });

  it("wraps a citation, leaving its footnote ref outside", () => {
    const text = "Sweet (Raphaelson, 2019, July)[^1].\n\n[^1]: Sugar.";
    const { container } = render(<Markdown text={text} />);

    const citation = container.querySelector(".citation");
    expect(citation?.textContent).toBe("(Raphaelson, 2019, July)");
    expect(citation?.nextElementSibling).toContainElement(screen.getByRole("link", { name: "1" }));
  });

  it("links each note's footnotes within it, though two cite the same label", () => {
    const { container } = render(
      <>
        <Markdown text={TEXT} />
        <Markdown text={TEXT} />
      </>,
    );

    // Each note's citation and back-link
    expect(container.querySelectorAll("a")).toHaveLength(4);
    for (const note of container.children) {
      for (const link of note.querySelectorAll("a")) {
        expect(note).toContainElement(document.getElementById(link.hash.slice(1)));
      }
    }
  });
});
