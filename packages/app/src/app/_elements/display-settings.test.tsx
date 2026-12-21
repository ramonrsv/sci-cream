import "@testing-library/jest-dom/vitest";

import { setupVitestCanvasMock } from "vitest-canvas-mock";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect } from "react";
import { ThemeProvider, useTheme } from "next-themes";

import { Theme, resolvedNextThemeToAppTheme } from "@/lib/theme";
import { GroupBy, GROUP_BY_LABELS, useGroupBy } from "@/lib/group-by";
import { GroupByProvider } from "@/app/_providers/group-by-provider";

import { DisplaySettings } from "./display-settings";

// ---------------------------------------------------------------------------
// Test helpers, mocks, and setup
// ---------------------------------------------------------------------------

/** Mocks the window.matchMedia function for testing purposes */
function mockMatchMedia(prefersDark: boolean) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi
      .fn()
      .mockImplementation((query: string) => ({
        matches: prefersDark && query === "(prefers-color-scheme: dark)",
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
  });
}

let currentTheme: Theme;
let currentGroupBy: GroupBy;

/** Reads the resolved theme and the grouping into closure variables for assertions */
function Probe() {
  const { resolvedTheme } = useTheme();
  const { groupBy } = useGroupBy();
  useEffect(() => {
    currentTheme = resolvedNextThemeToAppTheme(resolvedTheme);
  }, [resolvedTheme]);
  useEffect(() => {
    currentGroupBy = groupBy;
  }, [groupBy]);
  return null;
}

/** Wraps the control in the theme and grouping providers, as the real layout does */
function TestWrapper() {
  return (
    <ThemeProvider attribute="class">
      <GroupByProvider>
        <DisplaySettings />
        <Probe />
      </GroupByProvider>
    </ThemeProvider>
  );
}

/** Opens the panel and returns it */
async function openPanel(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Display settings" }));
  return screen.findByTestId("display-settings-panel");
}

// ---------------------------------------------------------------------------
// DisplaySettings component
// ---------------------------------------------------------------------------

describe("DisplaySettings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupVitestCanvasMock();
    localStorage.clear();
    document.documentElement.classList.remove("dark");
    mockMatchMedia(false);
  });

  afterEach(async () => {
    cleanup();
    document.documentElement.classList.remove("dark");
    await vi.waitFor(() => {}, { timeout: 100 });
  });

  it("renders a closed Display settings button", () => {
    render(<TestWrapper />);
    expect(screen.getByRole("button", { name: "Display settings" })).toBeInTheDocument();
    expect(screen.queryByTestId("display-settings-panel")).not.toBeInTheDocument();
  });

  it("opens a panel that says the settings are saved in this browser", async () => {
    const user = userEvent.setup();
    render(<TestWrapper />);
    const panel = await openPanel(user);
    expect(within(panel).getByText("Saved in this browser, signed in or not")).toBeInTheDocument();
    expect(within(panel).getByRole("radiogroup", { name: "Theme" })).toBeInTheDocument();
    expect(within(panel).getByRole("radiogroup", { name: "Group properties" })).toBeInTheDocument();
  });

  it("checks System when no theme was chosen", async () => {
    const user = userEvent.setup();
    render(<TestWrapper />);
    const panel = await openPanel(user);
    expect(within(panel).getByRole("radio", { name: "System" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  it("picking Dark applies the dark class and saves it to localStorage", async () => {
    const user = userEvent.setup();
    render(<TestWrapper />);
    const panel = await openPanel(user);
    await user.click(within(panel).getByRole("radio", { name: "Dark" }));
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(localStorage.getItem("theme")).toBe("dark");
    expect(currentTheme).toBe(Theme.Dark);
    expect(within(panel).getByRole("radio", { name: "Dark" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  it("picking Light after Dark removes the dark class", async () => {
    const user = userEvent.setup();
    render(<TestWrapper />);
    const panel = await openPanel(user);
    await user.click(within(panel).getByRole("radio", { name: "Dark" }));
    await user.click(within(panel).getByRole("radio", { name: "Light" }));
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(localStorage.getItem("theme")).toBe("light");
    expect(currentTheme).toBe(Theme.Light);
  });

  it("picking System follows a dark media preference", async () => {
    mockMatchMedia(true);
    const user = userEvent.setup();
    render(<TestWrapper />);
    const panel = await openPanel(user);
    await user.click(within(panel).getByRole("radio", { name: "Light" }));
    await user.click(within(panel).getByRole("radio", { name: "System" }));
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(localStorage.getItem("theme")).toBe("system");
    expect(currentTheme).toBe(Theme.Dark);
  });

  it("offers the three groupings with GroupedRepeat checked by default", async () => {
    const user = userEvent.setup();
    render(<TestWrapper />);
    const panel = await openPanel(user);
    const group = within(panel).getByRole("radiogroup", { name: "Group properties" });
    for (const label of Object.values(GROUP_BY_LABELS)) {
      expect(within(group).getByRole("radio", { name: label })).toBeInTheDocument();
    }
    expect(
      within(group).getByRole("radio", { name: GROUP_BY_LABELS[GroupBy.GroupedRepeat] }),
    ).toHaveAttribute("aria-checked", "true");
    expect(currentGroupBy).toBe(GroupBy.GroupedRepeat);
  });

  it("picking a grouping propagates it and saves it to localStorage", async () => {
    const user = userEvent.setup();
    render(<TestWrapper />);
    const panel = await openPanel(user);
    await user.click(
      within(panel).getByRole("radio", { name: GROUP_BY_LABELS[GroupBy.GroupedOnce] }),
    );
    expect(currentGroupBy).toBe(GroupBy.GroupedOnce);
    expect(localStorage.getItem("group-by")).toBe(JSON.stringify(GroupBy.GroupedOnce));
  });

  it("keeps the panel open after a pick, and Escape closes it", async () => {
    const user = userEvent.setup();
    render(<TestWrapper />);
    const panel = await openPanel(user);
    await user.click(within(panel).getByRole("radio", { name: "Dark" }));
    expect(screen.getByTestId("display-settings-panel")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByTestId("display-settings-panel")).not.toBeInTheDocument();
  });
});
