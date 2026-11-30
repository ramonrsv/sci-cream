import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { useRetainedState } from "@/lib/hooks/use-retained-state";

// Mock CSS import — Vite's CSS plugin tries to run PostCSS before vi.mock can intercept,
// so we need to stub the module at the Vite level via this vi.mock (hoisted before imports).
vi.mock("./globals.css", () => ({ default: {} }));

// Mock dependencies used by layout.tsx
vi.mock("geist/font/sans", () => ({ GeistSans: { variable: "--font-geist-sans" } }));
vi.mock("geist/font/mono", () => ({ GeistMono: { variable: "--font-geist-mono" } }));

vi.mock("@/app/_elements/web-vitals", () => ({
  WebVitals: () => <div data-testid="web-vitals" />,
}));

vi.mock("@vercel/analytics/next", () => ({ Analytics: () => <div data-testid="analytics" /> }));

vi.mock("@vercel/speed-insights/next", () => ({
  SpeedInsights: () => <div data-testid="speed-insights" />,
}));

vi.mock("@/app/navbar", () => ({
  Navbar: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("next-themes", () => ({
  ThemeProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("next-auth/react", () => ({
  SessionProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("@/app/_providers/session-resources-provider", () => ({
  SessionResourcesProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

const { default: RootLayout, metadata } = await import("./layout");

/** Text input whose value is retained, standing in for a page that unmounts on navigation. */
function RetainedProbe() {
  const [value, setValue] = useRetainedState<string>("layout-probe", "");
  return <input aria-label="probe" value={value} onChange={(e) => setValue(e.target.value)} />;
}

// ---------------------------------------------------------------------------
// RootLayout
// ---------------------------------------------------------------------------

describe("RootLayout", () => {
  it("renders children inside the body", () => {
    render(
      <RootLayout>
        <h1>Ice Cream Calculator</h1>
      </RootLayout>,
      // RootLayout renders <html> and <body>, so we target the document itself
      { container: document },
    );

    expect(screen.getByRole("heading", { name: "Ice Cream Calculator" })).toBeInTheDocument();
  });

  it("always includes WebVitals", () => {
    render(
      <RootLayout>
        <div />
      </RootLayout>,
      { container: document },
    );

    expect(screen.getByTestId("web-vitals")).toBeInTheDocument();
  });

  it("omits Analytics and SpeedInsights outside Vercel", () => {
    render(
      <RootLayout>
        <div />
      </RootLayout>,
      { container: document },
    );

    expect(screen.queryByTestId("analytics")).not.toBeInTheDocument();
    expect(screen.queryByTestId("speed-insights")).not.toBeInTheDocument();
  });

  it("includes Analytics and SpeedInsights on Vercel", () => {
    vi.stubEnv("VERCEL", "1");
    render(
      <RootLayout>
        <div />
      </RootLayout>,
      { container: document },
    );
    vi.unstubAllEnvs();

    expect(screen.getByTestId("analytics")).toBeInTheDocument();
    expect(screen.getByTestId("speed-insights")).toBeInTheDocument();
  });

  it("sets lang=en on the html element", () => {
    render(
      <RootLayout>
        <div />
      </RootLayout>,
      { container: document },
    );

    expect(document.documentElement.lang).toBe("en");
  });

  it("applies font variables and antialiased class to the body", () => {
    render(
      <RootLayout>
        <div />
      </RootLayout>,
      { container: document },
    );

    const body = document.body;
    expect(body.className).toContain("--font-geist-sans");
    expect(body.className).toContain("--font-geist-mono");
    expect(body.className).toContain("antialiased");
  });

  it("keeps retained state across a page unmounting and mounting again", () => {
    const layoutWith = (page: React.ReactNode) => <RootLayout>{page}</RootLayout>;
    const { rerender } = render(layoutWith(<RetainedProbe />), { container: document });
    fireEvent.change(screen.getByLabelText("probe"), { target: { value: "kept" } });

    rerender(layoutWith(null));
    rerender(layoutWith(<RetainedProbe />));

    expect(screen.getByLabelText("probe")).toHaveValue("kept");
  });
});

// ---------------------------------------------------------------------------
// metadata
// ---------------------------------------------------------------------------

describe("metadata", () => {
  it("has the correct title", () => {
    expect(metadata.title).toEqual({
      default: "Sci-Cream | Ice Cream Calculator & Science",
      template: "%s | Sci-Cream",
    });
  });

  it("has a description", () => {
    expect(metadata.description).toBe(
      "Ice cream recipe software: auto-balance mixes, predict sweetness and texture, compare and " +
        "share recipes, plus science docs and an open-source library.",
    );
  });

  it("resolves relative URLs against the production origin", () => {
    expect(String(metadata.metadataBase)).toBe("https://www.sci-cream.ca/");
  });

  it("gives link previews the site's name, and no title or URL every page would inherit", () => {
    expect(metadata.openGraph).toEqual({ siteName: "Sci-Cream", type: "website" });
  });

  it("asks X for the large card", () => {
    expect(metadata.twitter).toEqual({ card: "summary_large_image" });
  });

  it("sets no canonical URL, which every page would inherit", () => {
    expect(metadata.alternates).toBeUndefined();
  });
});
