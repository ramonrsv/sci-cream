import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

import { setLocalStorage } from "@/lib/local-storage";
import { STORAGE_KEYS } from "@/lib/storage-keys";

type Event = { url: string };
type Props = { beforeSend: (event: Event) => Event | null };

const mockAnalytics = vi.fn<(props: Props) => null>(() => null);
const mockSpeedInsights = vi.fn<(props: Props) => null>(() => null);
vi.mock("@vercel/analytics/next", () => ({ Analytics: mockAnalytics }));
vi.mock("@vercel/speed-insights/next", () => ({ SpeedInsights: mockSpeedInsights }));

const { VercelInsights } = await import("@/app/_elements/vercel-insights");

const EVENT: Event = { url: "https://www.sci-cream.ca/calculator" };

/** What each package's `beforeSend` returns for {@link EVENT}, Web Analytics first */
function sentEvents(): (Event | null)[] {
  render(<VercelInsights />);
  return [mockAnalytics, mockSpeedInsights].map((mock) => mock.mock.calls[0][0].beforeSend(EVENT));
}

// ---------------------------------------------------------------------------
// VercelInsights
// ---------------------------------------------------------------------------

describe("VercelInsights", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    localStorage.clear();
    // jsdom has no `navigator.webdriver`; the tests that need one define it on the instance
    Reflect.deleteProperty(navigator, "webdriver");
  });

  it("renders Web Analytics and Speed Insights", () => {
    render(<VercelInsights />);

    expect(mockAnalytics).toHaveBeenCalledOnce();
    expect(mockSpeedInsights).toHaveBeenCalledOnce();
  });

  it("sends the events of an ordinary visit", () => {
    expect(sentEvents()).toEqual([EVENT, EVENT]);
  });

  it("drops the events of an automated browser", () => {
    Object.defineProperty(navigator, "webdriver", { value: true, configurable: true });

    expect(sentEvents()).toEqual([null, null]);
  });

  it("drops the events of a browser that opts out", () => {
    setLocalStorage(STORAGE_KEYS.trackingOptOut, true);

    expect(sentEvents()).toEqual([null, null]);
  });

  it("sends the events of a browser whose opt-out is false", () => {
    setLocalStorage(STORAGE_KEYS.trackingOptOut, false);

    expect(sentEvents()).toEqual([EVENT, EVENT]);
  });
});
