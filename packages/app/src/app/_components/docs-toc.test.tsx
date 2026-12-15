import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, within, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { APP_CONTENT_ID } from "@/lib/app-shell";
import type { DocsNavNode } from "@/lib/docs";

let mockPathname = "/docs";

vi.mock("next/navigation", () => ({ usePathname: () => mockPathname }));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
  } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const { DocsToc } = await import("./docs-toc");

/** Two roots, one with a child page, and headings spanning a listed and an unlisted level. */
function sampleNav(): DocsNavNode[] {
  return [
    {
      slug: "overview",
      title: "Overview",
      headings: [
        { id: "crate", text: "Crate", level: 2 },
        { id: "internals", text: "Internals", level: 4 },
      ],
      children: [],
    },
    {
      slug: "other-resources",
      title: "Other Resources",
      headings: [{ id: "sources", text: "Sources", level: 2 }],
      children: [
        {
          slug: "other-resources/science",
          title: "Science",
          headings: [{ id: "underbelly", text: "Underbelly", level: 2 }],
          children: [],
        },
      ],
    },
  ];
}

/** A nav node without headings, for cases about which pages are listed. */
function navNode(slug: string, title: string, children: DocsNavNode[] = []): DocsNavNode {
  return { slug, title, headings: [], children };
}

/** A page with two child pages, each with one of its own: branches two levels deep. */
function deepNav(): DocsNavNode[] {
  return [
    navNode("hub", "Hub", [
      navNode("hub/topic", "Topic", [navNode("hub/topic/detail", "Detail")]),
      navNode("hub/side", "Side", [navNode("hub/side/aside", "Aside")]),
    ]),
  ];
}

beforeEach(() => {
  mockPathname = "/docs";
});

afterEach(() => cleanup());

describe("DocsToc", () => {
  it("links every top-level page, and the nested pages of the branch being read", () => {
    mockPathname = "/docs/other-resources";
    render(<DocsToc nav={sampleNav()} />);

    expect(screen.getByRole("link", { name: "Overview" })).toHaveAttribute(
      "href",
      "/docs/overview",
    );
    expect(screen.getByRole("link", { name: "Other Resources" })).toHaveAttribute(
      "href",
      "/docs/other-resources",
    );
    expect(screen.getByRole("link", { name: "Science" })).toHaveAttribute(
      "href",
      "/docs/other-resources/science",
    );
  });

  it("names the nav, there being a second nav in the app shell", () => {
    render(<DocsToc nav={sampleNav()} />);

    expect(screen.getByRole("navigation", { name: "Documentation" })).toBeInTheDocument();
  });

  it("marks only the page being read", () => {
    mockPathname = "/docs/overview";
    render(<DocsToc nav={sampleNav()} />);

    expect(screen.getByRole("link", { name: "Overview" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Other Resources" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("matches the route exactly, so a parent is not marked by its child", () => {
    mockPathname = "/docs/other-resources/science";
    render(<DocsToc nav={sampleNav()} />);

    expect(screen.getByRole("link", { name: "Science" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Other Resources" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("marks nothing on the generated index, which has no page of its own", () => {
    render(<DocsToc nav={sampleNav()} />);

    expect(document.querySelector("[aria-current]")).toBeNull();
  });

  it("lists headings under the page being read only", () => {
    mockPathname = "/docs/overview";
    render(<DocsToc nav={sampleNav()} />);

    expect(screen.getByRole("link", { name: "Crate" })).toHaveAttribute("href", "#crate");
    expect(screen.queryByRole("link", { name: "Sources" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Underbelly" })).toBeNull();
  });

  it("lists h2 and h3 headings, leaving deeper ones out", () => {
    mockPathname = "/docs/overview";
    render(<DocsToc nav={sampleNav()} />);

    expect(screen.getByRole("link", { name: "Crate" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Internals" })).toBeNull();
  });

  it("nests a child page under its parent's entry", () => {
    mockPathname = "/docs/other-resources";
    render(<DocsToc nav={sampleNav()} />);

    const parent = screen.getByRole("link", { name: "Other Resources" }).closest("li");
    expect(parent).not.toBeNull();
    expect(within(parent!).getByRole("link", { name: "Science" })).toBeInTheDocument();
  });

  it.each([
    ["the generated index", "/docs"],
    ["a page in another branch", "/docs/overview"],
  ])("leaves a page's nested pages out on %s", (_label, pathname) => {
    mockPathname = pathname;
    render(<DocsToc nav={sampleNav()} />);

    expect(screen.getByRole("link", { name: "Other Resources" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Science" })).toBeNull();
  });

  it("opens every level of the branch being read, and no other branch", () => {
    mockPathname = "/docs/hub/topic/detail";
    render(<DocsToc nav={deepNav()} />);

    expect(screen.getByRole("link", { name: "Detail" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Side" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Aside" })).toBeNull();
  });

  it("opens no branch whose route merely prefixes the one being read", () => {
    mockPathname = "/docs/hub-notes";
    render(<DocsToc nav={[...deepNav(), navNode("hub-notes", "Hub Notes")]} />);

    expect(screen.getByRole("link", { name: "Hub Notes" })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("link", { name: "Topic" })).toBeNull();
  });

  it("starts the mobile list collapsed and expands it on toggle", async () => {
    const user = userEvent.setup();
    render(<DocsToc nav={sampleNav()} />);

    const toggle = screen.getByRole("button", { name: /contents/i });
    const nav = screen.getByRole("navigation", { name: "Documentation" });
    const [list] = within(nav).getAllByRole("list");
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(list.id).not.toBe("");
    expect(toggle).toHaveAttribute("aria-controls", list.id);

    await user.click(toggle);

    expect(toggle).toHaveAttribute("aria-expanded", "true");
  });

  it("collapses the mobile list once a page is picked", async () => {
    const user = userEvent.setup();
    render(<DocsToc nav={sampleNav()} />);

    const toggle = screen.getByRole("button", { name: /contents/i });
    await user.click(toggle);
    await user.click(screen.getByRole("link", { name: "Overview" }));

    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  it("marks the heading in view as the location, the page link holding `page`", async () => {
    const observers: { emit: (id: string) => void }[] = [];

    /** A stand-in observer, jsdom having none; the hook skips observing without one. */
    class Stub {
      /** Records an `emit` that reports one heading as having entered the band. */
      constructor(private callback: IntersectionObserverCallback) {
        observers.push({
          emit: (id) =>
            this.callback(
              [{ target: { id }, isIntersecting: true }] as unknown as IntersectionObserverEntry[],
              this as unknown as IntersectionObserver,
            ),
        });
      }
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    }
    vi.stubGlobal("IntersectionObserver", Stub);

    const scroller = document.createElement("div");
    scroller.id = APP_CONTENT_ID;
    scroller.innerHTML = `<h2 id="crate"></h2>`;
    document.body.appendChild(scroller);

    mockPathname = "/docs/overview";
    render(<DocsToc nav={sampleNav()} />);

    await act(async () => observers[0]?.emit("crate"));

    expect(screen.getByRole("link", { name: "Crate" })).toHaveAttribute("aria-current", "location");
    expect(screen.getByRole("link", { name: "Overview" })).toHaveAttribute("aria-current", "page");

    vi.unstubAllGlobals();
    scroller.remove();
  });

  it("collapses the mobile list once a heading is picked", async () => {
    mockPathname = "/docs/overview";
    const user = userEvent.setup();
    render(<DocsToc nav={sampleNav()} />);

    const toggle = screen.getByRole("button", { name: /contents/i });
    await user.click(toggle);
    await user.click(screen.getByRole("link", { name: "Crate" }));

    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });
});
