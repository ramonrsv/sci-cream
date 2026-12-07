import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { STORAGE_KEYS } from "@/lib/storage-keys";
import { onLayoutReset, saveLayouts } from "@/lib/calculator-layout";

// ---------------------------------------------------------------------------
// Test helpers, mocks, and setup
// ---------------------------------------------------------------------------

let mockPathname = "/";

vi.mock("next-auth/react", () => ({
  useSession: vi.fn().mockReturnValue({ data: null, status: "unauthenticated" }),
  signIn: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("next/navigation", () => ({ usePathname: () => mockPathname }));

vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element -- Simplify testing by using img tag
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

// Passes the rest through, so a test can read a link's classes
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const { Navbar } = await import("./navbar");

/** Build a `ResponsiveLayouts`-ish payload that's valid enough to round-trip through storage */
function sampleStoredLayouts() {
  return { lg: [{ i: "recipe", x: 0, y: 0, w: 4, h: 4 }] } as unknown as Parameters<
    typeof saveLayouts
  >[0];
}

// ---------------------------------------------------------------------------
// Reset layout button
// ---------------------------------------------------------------------------

describe("Header — reset layout button", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mockPathname = "/";
  });

  afterEach(() => {
    cleanup();
  });

  it("does not render the reset button on non-calculator routes", async () => {
    mockPathname = "/recipes";

    render(
      <Navbar>
        <div />
      </Navbar>,
    );

    // Wait for the navbar to mount (renders an empty header until `mounted` is set).
    // The default unpinned state titles the toggle "Pin sidebar".
    await screen.findByRole("button", { name: /pin sidebar/i });
    expect(screen.queryByRole("button", { name: /reset calculator layout/i })).toBeNull();
  });

  it("renders the reset button on the /calculator route", async () => {
    mockPathname = "/calculator";

    render(
      <Navbar>
        <div />
      </Navbar>,
    );

    expect(
      await screen.findByRole("button", { name: /reset calculator layout/i }),
    ).toBeInTheDocument();
  });

  it("clears stored layouts and notifies subscribers when the user confirms", async () => {
    mockPathname = "/calculator";
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
    const resetHandler = vi.fn();
    const unsubscribe = onLayoutReset(resetHandler);

    // Seed storage so we can verify it gets cleared
    saveLayouts(sampleStoredLayouts());
    expect(localStorage.getItem(STORAGE_KEYS.calculatorLayouts)).not.toBeNull();

    render(
      <Navbar>
        <div />
      </Navbar>,
    );
    const button = await screen.findByRole("button", { name: /reset calculator layout/i });
    await user.click(button);

    expect(confirmSpy).toHaveBeenCalledOnce();
    expect(localStorage.getItem(STORAGE_KEYS.calculatorLayouts)).toBeNull();
    await waitFor(() => expect(resetHandler).toHaveBeenCalledOnce());

    unsubscribe();
    confirmSpy.mockRestore();
  });

  it("leaves storage intact and does not notify subscribers when the user cancels", async () => {
    mockPathname = "/calculator";
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);
    const resetHandler = vi.fn();
    const unsubscribe = onLayoutReset(resetHandler);

    saveLayouts(sampleStoredLayouts());
    const before = localStorage.getItem(STORAGE_KEYS.calculatorLayouts);

    render(
      <Navbar>
        <div />
      </Navbar>,
    );
    const button = await screen.findByRole("button", { name: /reset calculator layout/i });
    await user.click(button);

    expect(confirmSpy).toHaveBeenCalledOnce();
    expect(localStorage.getItem(STORAGE_KEYS.calculatorLayouts)).toBe(before);
    expect(resetHandler).not.toHaveBeenCalled();

    unsubscribe();
    confirmSpy.mockRestore();
  });
});

// ---------------------------------------------------------------------------
// Sidebar pin / unpin / peek
// ---------------------------------------------------------------------------

/**
 * Stub `matchMedia` per query so a test can place the navbar in any width×pointer quadrant:
 * `(min-width: …)` reports `wide`, `(hover: …)` reports `hover`. Without a stub jsdom has no
 * `matchMedia`, so both signals fall back to their mobile-first defaults (narrow + touch).
 */
function stubViewport({ wide, hover }: { wide: boolean; hover: boolean }) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi
      .fn()
      .mockImplementation((query: string) => ({
        matches: query.includes("hover") ? hover : wide,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
  });
}

describe("Header / Sidebar — pin and peek", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mockPathname = "/";
  });

  afterEach(() => {
    cleanup();
    // jsdom has no matchMedia; drop any desktop stub so the next test defaults to mobile.
    Reflect.deleteProperty(window, "matchMedia");
  });

  it("starts hidden with a hamburger on mobile", async () => {
    render(
      <Navbar>
        <div />
      </Navbar>,
    );

    expect(await screen.findByRole("button", { name: "Peek sidebar" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pin sidebar" })).toBeInTheDocument();
    expect(screen.getByRole("complementary")).toHaveClass("w-0");
  });

  it("the toggle pins the sidebar to the rail and persists the state", async () => {
    const user = userEvent.setup();
    render(
      <Navbar>
        <div />
      </Navbar>,
    );

    await user.click(await screen.findByRole("button", { name: "Pin sidebar" }));

    expect(screen.getByRole("button", { name: "Unpin sidebar" })).toBeInTheDocument();
    expect(screen.getByRole("complementary")).toHaveClass("w-14");
    expect(localStorage.getItem(STORAGE_KEYS.sidebarPinned)).toBe("true");
  });

  it("the hamburger opens the peek drawer", async () => {
    const user = userEvent.setup();
    render(
      <Navbar>
        <div />
      </Navbar>,
    );

    await user.click(await screen.findByRole("button", { name: "Peek sidebar" }));

    expect(screen.getByRole("complementary")).toHaveClass("w-54");
    expect(screen.getByRole("button", { name: "Un-peek sidebar" })).toBeInTheDocument();
  });

  it("a pointer down outside the sidebar and header dismisses the peek", async () => {
    const user = userEvent.setup();
    render(
      <Navbar>
        <div data-testid="content" />
      </Navbar>,
    );

    await user.click(await screen.findByRole("button", { name: "Peek sidebar" }));
    expect(screen.getByRole("complementary")).toHaveClass("w-54");

    fireEvent.pointerDown(screen.getByTestId("content"));

    expect(screen.getByRole("complementary")).toHaveClass("w-0");
  });

  it("a tap in a frame dismisses the peek, though only the frame sees the pointer", async () => {
    const user = userEvent.setup();
    render(
      <Navbar>
        <iframe title="API documentation" />
      </Navbar>,
    );

    await user.click(await screen.findByRole("button", { name: "Peek sidebar" }));
    expect(screen.getByRole("complementary")).toHaveClass("w-54");

    // What this window sees of the tap: the frame takes focus
    screen.getByTitle("API documentation").focus();
    fireEvent.blur(window);

    expect(screen.getByRole("complementary")).toHaveClass("w-0");
  });

  it("dismisses the peek drawer when navigating on mobile", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <Navbar>
        <div />
      </Navbar>,
    );

    await user.click(await screen.findByRole("button", { name: "Peek sidebar" }));
    expect(screen.getByRole("complementary")).toHaveClass("w-54");

    // Navigating resets the tapped peek so the drawer doesn't linger over the new page.
    mockPathname = "/recipes";
    rerender(
      <Navbar>
        <div />
      </Navbar>,
    );

    expect(screen.getByRole("complementary")).toHaveClass("w-0");
  });

  it("opens the API docs in place, as the app frames them", async () => {
    render(
      <Navbar>
        <div />
      </Navbar>,
    );

    const api = await screen.findByRole("link", { name: "API" });
    expect(api).toHaveAttribute("href", "/rustdoc/sci_cream/index.html");
    expect(api).not.toHaveAttribute("target");
  });

  it("dismisses the peek drawer when opening the API docs on mobile", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <Navbar>
        <div />
      </Navbar>,
    );

    await user.click(await screen.findByRole("button", { name: "Peek sidebar" }));
    expect(screen.getByRole("complementary")).toHaveClass("w-54");

    // Opening them is a navigation, which dismisses the drawer as any other does
    mockPathname = "/rustdoc/sci_cream/index.html";
    rerender(
      <Navbar>
        <div />
      </Navbar>,
    );

    expect(screen.getByRole("complementary")).toHaveClass("w-0");
  });

  it("keeps the peek drawer open when navigating on desktop", async () => {
    stubViewport({ wide: true, hover: true });
    const { rerender } = render(
      <Navbar>
        <div />
      </Navbar>,
    );

    // Wait for the desktop layout (logo, not hamburger) to resolve, then hover to peek.
    await screen.findByRole("img", { name: "Sci-Cream" });
    const sidebar = screen.getByRole("complementary");
    fireEvent.mouseEnter(sidebar);
    expect(sidebar).toHaveClass("w-54");

    // Desktop peek follows hover, so a navigation leaves the drawer open.
    mockPathname = "/recipes";
    rerender(
      <Navbar>
        <div />
      </Navbar>,
    );

    expect(screen.getByRole("complementary")).toHaveClass("w-54");
  });

  it("renders the logo and hover-opens the drawer on desktop", async () => {
    stubViewport({ wide: true, hover: true });
    render(
      <Navbar>
        <div />
      </Navbar>,
    );

    // Desktop shows the logo, not the hamburger.
    expect(await screen.findByRole("img", { name: "Sci-Cream" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Peek sidebar" })).toBeNull();

    const sidebar = screen.getByRole("complementary");
    expect(sidebar).toHaveClass("w-0");

    fireEvent.mouseEnter(sidebar);
    expect(sidebar).toHaveClass("w-54");
  });

  it("shows the hamburger on a wide touch device (not the desktop logo)", async () => {
    stubViewport({ wide: true, hover: false });
    render(
      <Navbar>
        <div />
      </Navbar>,
    );

    // Wide but touch (landscape phone): the peek affordance is the hamburger, not the logo.
    expect(await screen.findByRole("button", { name: "Peek sidebar" })).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "Sci-Cream" })).toBeNull();
  });

  it("dismisses the peek drawer when navigating on a wide touch device", async () => {
    stubViewport({ wide: true, hover: false });
    const user = userEvent.setup();
    const { rerender } = render(
      <Navbar>
        <div />
      </Navbar>,
    );

    await user.click(await screen.findByRole("button", { name: "Peek sidebar" }));
    expect(screen.getByRole("complementary")).toHaveClass("w-54");

    // A landscape phone is wide yet touch: a tap-navigation must still dismiss the peek.
    mockPathname = "/recipes";
    rerender(
      <Navbar>
        <div />
      </Navbar>,
    );

    expect(screen.getByRole("complementary")).toHaveClass("w-0");
  });

  it("does not hover-peek on a wide touch device", async () => {
    stubViewport({ wide: true, hover: false });
    render(
      <Navbar>
        <div />
      </Navbar>,
    );

    await screen.findByRole("button", { name: "Peek sidebar" });
    const sidebar = screen.getByRole("complementary");
    expect(sidebar).toHaveClass("w-0");

    // Without a hovering pointer there is no hover-to-peek; the drawer stays hidden.
    fireEvent.mouseEnter(sidebar);
    expect(sidebar).toHaveClass("w-0");
  });

  it("uses the logo and hover-peek in a narrow mouse window", async () => {
    stubViewport({ wide: false, hover: true });
    render(
      <Navbar>
        <div />
      </Navbar>,
    );

    // Narrow yet mouse-driven: logo (not hamburger), and hover opens the peek.
    expect(await screen.findByRole("img", { name: "Sci-Cream" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Peek sidebar" })).toBeNull();

    const sidebar = screen.getByRole("complementary");
    expect(sidebar).toHaveClass("w-0");
    fireEvent.mouseEnter(sidebar);
    expect(sidebar).toHaveClass("w-54");
  });
});

// ---------------------------------------------------------------------------
// Home
// ---------------------------------------------------------------------------

describe("Header / Sidebar — home", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mockPathname = "/";
  });

  afterEach(() => {
    cleanup();
    Reflect.deleteProperty(window, "matchMedia");
  });

  it("titles the home page Home, and marks its sidebar item active there alone", async () => {
    const { rerender } = render(
      <Navbar>
        <div />
      </Navbar>,
    );

    expect(await screen.findByRole("heading", { name: "Home" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Home" })).toHaveClass("sidebar-item-active");

    // Every path starts with `/`, so Home must not stay lit on the pages under it
    mockPathname = "/calculator";
    rerender(
      <Navbar>
        <div />
      </Navbar>,
    );

    expect(screen.getByRole("heading", { name: "Calculator" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Home" })).not.toHaveClass("sidebar-item-active");
    expect(screen.getByRole("link", { name: "Calculator" })).toHaveClass("sidebar-item-active");
  });

  it("titles every page of the API docs API, and marks its item active there", async () => {
    mockPathname = "/rustdoc/sci_cream/recipe/struct.Recipe.html";
    render(
      <Navbar>
        <div />
      </Navbar>,
    );

    expect(await screen.findByRole("heading", { name: "API" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "API" })).toHaveClass("sidebar-item-active");
  });

  it.each(["/recipes/underbelly/standard-base", "/recipes/underbelly"])(
    "titles %s, a built-in recipe's or its author's page, Recipes, and marks its item active",
    async (pathname) => {
      mockPathname = pathname;
      render(
        <Navbar>
          <div />
        </Navbar>,
      );

      expect(await screen.findByRole("heading", { name: "Recipes" })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Recipes" })).toHaveClass("sidebar-item-active");
    },
  );

  it("titles a built-in ingredient's page Ingredients, and marks its item active", async () => {
    mockPathname = "/ingredients/cocoa-powder-10-12-fat";
    render(
      <Navbar>
        <div />
      </Navbar>,
    );

    expect(await screen.findByRole("heading", { name: "Ingredients" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ingredients" })).toHaveClass("sidebar-item-active");
  });

  it("leaves its chrome off a built-in recipe's embed", async () => {
    mockPathname = "/share/embed/recipes/underbelly/standard-base";
    render(
      <Navbar>
        <div data-testid="embed-content" />
      </Navbar>,
    );

    expect(await screen.findByTestId("embed-content")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Recipes" })).not.toBeInTheDocument();
  });

  it("links the logo to the home page, where the header shows it", async () => {
    stubViewport({ wide: true, hover: true });
    render(
      <Navbar>
        <div />
      </Navbar>,
    );

    const logo = await screen.findByRole("img", { name: "Sci-Cream" });
    expect(logo.closest("a")).toHaveAttribute("href", "/");
  });
});
