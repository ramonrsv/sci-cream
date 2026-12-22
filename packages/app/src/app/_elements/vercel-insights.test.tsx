import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

import { UNTRACKED_PARAM } from "@/lib/app-shell";
import { getLocalStorage, setLocalStorage } from "@/lib/local-storage";
import { STORAGE_KEYS } from "@/lib/storage-keys";

type Event = { url: string };
type Props = { beforeSend: (event: Event) => Event | null };

/** The part of `useSession()`'s result the component reads */
type SessionState = {
  data: { user?: { trackingOptOut?: boolean } } | null;
  status: "loading" | "authenticated" | "unauthenticated";
};

const mockAnalytics = vi.fn<(props: Props) => null>(() => null);
const mockSpeedInsights = vi.fn<(props: Props) => null>(() => null);
const mockUseSession = vi.fn<() => SessionState>();
vi.mock("@vercel/analytics/next", () => ({ Analytics: mockAnalytics }));
vi.mock("@vercel/speed-insights/next", () => ({ SpeedInsights: mockSpeedInsights }));
vi.mock("next-auth/react", () => ({ useSession: mockUseSession }));

const { VercelInsights } = await import("@/app/_elements/vercel-insights");

const EVENT: Event = { url: "https://www.sci-cream.ca/calculator" };

const LOADING: SessionState = { data: null, status: "loading" };
const SIGNED_OUT: SessionState = { data: null, status: "unauthenticated" };
const signedIn = (user: { trackingOptOut?: boolean }): SessionState => ({
  data: { user },
  status: "authenticated",
});

/** What each package's `beforeSend` returns for `event`, Web Analytics first */
function sentEvents(event: Event = EVENT): (Event | null)[] {
  render(<VercelInsights />);
  return [mockAnalytics, mockSpeedInsights].map((mock) => mock.mock.calls[0][0].beforeSend(event));
}

const cachedOptOut = () => getLocalStorage<boolean>(STORAGE_KEYS.trackingOptOut);

// ---------------------------------------------------------------------------
// VercelInsights
// ---------------------------------------------------------------------------

describe("VercelInsights", () => {
  beforeEach(() => {
    mockUseSession.mockReturnValue(SIGNED_OUT);
  });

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

  it.each([
    `/calculator?${UNTRACKED_PARAM}`,
    `/signin?registered=true&${UNTRACKED_PARAM}=1`,
    `/share?${UNTRACKED_PARAM}#recipe`,
  ])("drops the events of %s, a URL with the untracked param", (path) => {
    expect(sentEvents({ url: `https://www.sci-cream.ca${path}` })).toEqual([null, null]);
  });

  it("sends the events of a URL naming the param only outside its query", () => {
    const event = { url: `https://www.sci-cream.ca/${UNTRACKED_PARAM}#${UNTRACKED_PARAM}` };

    expect(sentEvents(event)).toEqual([event, event]);
  });

  it("drops the events of a user who opts out, and caches the opt-out", () => {
    mockUseSession.mockReturnValue(signedIn({ trackingOptOut: true }));

    expect(sentEvents()).toEqual([null, null]);
    expect(cachedOptOut()).toBe(true);
  });

  it("sends the events of a user who doesn't opt out, and clears the cached opt-out", () => {
    setLocalStorage(STORAGE_KEYS.trackingOptOut, true);
    mockUseSession.mockReturnValue(signedIn({ trackingOptOut: false }));

    expect(sentEvents()).toEqual([EVENT, EVENT]);
    expect(cachedOptOut()).toBeNull();
  });

  it("clears the cached opt-out of a session from a token predating the field", () => {
    setLocalStorage(STORAGE_KEYS.trackingOptOut, true);
    mockUseSession.mockReturnValue(signedIn({}));

    expect(sentEvents()).toEqual([EVENT, EVENT]);
    expect(cachedOptOut()).toBeNull();
  });

  it("clears the cached opt-out once signed out", () => {
    setLocalStorage(STORAGE_KEYS.trackingOptOut, true);

    expect(sentEvents()).toEqual([EVENT, EVENT]);
    expect(cachedOptOut()).toBeNull();
  });

  it("drops the events of a browser with a cached opt-out while the session loads", () => {
    setLocalStorage(STORAGE_KEYS.trackingOptOut, true);
    mockUseSession.mockReturnValue(LOADING);

    expect(sentEvents()).toEqual([null, null]);
    expect(cachedOptOut()).toBe(true);
  });

  it("sends the events of a browser whose cached opt-out is false while the session loads", () => {
    setLocalStorage(STORAGE_KEYS.trackingOptOut, false);
    mockUseSession.mockReturnValue(LOADING);

    expect(sentEvents()).toEqual([EVENT, EVENT]);
  });
});
