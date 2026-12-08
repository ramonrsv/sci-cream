import "@testing-library/jest-dom/vitest";

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, act, fireEvent } from "@testing-library/react";

import { Markdown, MarkdownField } from "@/app/_elements/markdown";

describe("MarkdownField tab persistence", () => {
  const KEY = "test-field";

  /** Renders the field and lets the mount effect that restores the stored tab run. */
  const renderField = async (persistKey?: string) => {
    const view = render(<MarkdownField value="body" onChange={() => {}} persistKey={persistKey} />);
    await act(async () => {});
    return view;
  };

  const clickTab = async (name: "Write" | "Preview") => {
    fireEvent.click(screen.getByRole("tab", { name }));
    await act(async () => {});
  };

  beforeEach(() => localStorage.clear());
  afterEach(() => cleanup());

  it("defaults to the Write tab", async () => {
    await renderField(KEY);
    expect(screen.getByRole("tab", { name: "Write" })).toHaveAttribute("aria-selected", "true");
  });

  it("persists the selected tab under <persistKey>:tab", async () => {
    await renderField(KEY);
    await clickTab("Preview");
    expect(localStorage.getItem(`${KEY}:tab`)).toBe(JSON.stringify("preview"));
  });

  it("restores a stored tab on mount", async () => {
    localStorage.setItem(`${KEY}:tab`, JSON.stringify("preview"));
    await renderField(KEY);
    expect(screen.getByRole("tab", { name: "Preview" })).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByLabelText("Comments")).not.toBeInTheDocument();
  });

  it("falls back to Write when the stored tab is not a valid tab name", async () => {
    localStorage.setItem(`${KEY}:tab`, JSON.stringify("bogus"));
    await renderField(KEY);
    expect(screen.getByRole("tab", { name: "Write" })).toHaveAttribute("aria-selected", "true");
  });

  it("keeps each persistKey's tab independent", async () => {
    await renderField(KEY);
    await clickTab("Preview");
    cleanup();

    await renderField("other-field");
    expect(screen.getByRole("tab", { name: "Write" })).toHaveAttribute("aria-selected", "true");
    expect(localStorage.getItem(`${KEY}:tab`)).toBe(JSON.stringify("preview"));
  });

  it("does not touch storage when persistKey is undefined", async () => {
    await renderField();
    await clickTab("Preview");
    expect(screen.getByRole("tab", { name: "Preview" })).toHaveAttribute("aria-selected", "true");
    expect(localStorage.length).toBe(0);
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
