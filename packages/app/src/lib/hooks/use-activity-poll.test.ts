import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { cleanup, renderHook } from "@testing-library/react";

import { useActivityPoll, type ActivityPollOptions } from "./use-activity-poll";

const INTERVAL = 60_000;
const IDLE = 5 * 60_000;
const GAP = 5_000;

const OPTIONS: ActivityPollOptions = {
  enabled: true,
  intervalMs: INTERVAL,
  idleMs: IDLE,
  minGapMs: GAP,
};

/** Make the tab hidden or visible, firing `visibilitychange` as a browser would. */
function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
  document.dispatchEvent(new Event("visibilitychange"));
}

/** Some input from the user. */
function giveInput() {
  window.dispatchEvent(new Event("pointerdown"));
}

describe("useActivityPoll", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setVisibility("visible");
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("polls on mount and then every interval while the user is active", () => {
    const poll = vi.fn();
    renderHook(() => useActivityPoll(poll, OPTIONS));
    expect(poll).toHaveBeenCalledTimes(1);

    for (let i = 0; i < 3; i++) {
      vi.advanceTimersByTime(INTERVAL - 1);
      giveInput();
      vi.advanceTimersByTime(1);
    }
    expect(poll).toHaveBeenCalledTimes(4);
  });

  it("does nothing when disabled", () => {
    const poll = vi.fn();
    renderHook(() => useActivityPoll(poll, { ...OPTIONS, enabled: false }));
    giveInput();
    setVisibility("visible");
    window.dispatchEvent(new Event("focus"));
    vi.advanceTimersByTime(10 * INTERVAL);
    expect(poll).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("stops once the user has been idle, and polls again on their next input", () => {
    const poll = vi.fn();
    renderHook(() => useActivityPoll(poll, OPTIONS));

    vi.advanceTimersByTime(IDLE + 10 * INTERVAL);
    // Polled on mount and on each tick before the idle cutoff, none after.
    const beforeIdle = Math.ceil(IDLE / INTERVAL);
    expect(poll).toHaveBeenCalledTimes(beforeIdle);
    expect(vi.getTimerCount()).toBe(0);

    giveInput();
    expect(poll).toHaveBeenCalledTimes(beforeIdle + 1);
    vi.advanceTimersByTime(INTERVAL);
    expect(poll).toHaveBeenCalledTimes(beforeIdle + 2);
  });

  it("stops while the tab is hidden and polls when it shows again", () => {
    const poll = vi.fn();
    renderHook(() => useActivityPoll(poll, OPTIONS));

    setVisibility("hidden");
    vi.advanceTimersByTime(10 * INTERVAL);
    expect(poll).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);

    setVisibility("visible");
    expect(poll).toHaveBeenCalledTimes(2);
    giveInput();
    vi.advanceTimersByTime(INTERVAL);
    expect(poll).toHaveBeenCalledTimes(3);
  });

  it("polls once when focus and visibility arrive together", () => {
    const poll = vi.fn();
    renderHook(() => useActivityPoll(poll, OPTIONS));
    setVisibility("hidden");
    vi.advanceTimersByTime(INTERVAL);

    setVisibility("visible");
    window.dispatchEvent(new Event("focus"));
    expect(poll).toHaveBeenCalledTimes(2);
  });

  it("polls on navigation, but not twice within the gap", () => {
    const poll = vi.fn();
    const { rerender } = renderHook(
      ({ path }) => useActivityPoll(poll, { ...OPTIONS, navigationKey: path }),
      { initialProps: { path: "/a" } },
    );
    expect(poll).toHaveBeenCalledTimes(1);

    rerender({ path: "/b" });
    expect(poll).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(GAP);
    rerender({ path: "/c" });
    expect(poll).toHaveBeenCalledTimes(2);
  });

  it("calls the latest callback", () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = renderHook(({ poll }) => useActivityPoll(poll, OPTIONS), {
      initialProps: { poll: first },
    });
    rerender({ poll: second });
    giveInput();
    vi.advanceTimersByTime(INTERVAL);
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
  });

  it("removes its timer and listeners on unmount", () => {
    const poll = vi.fn();
    const { unmount } = renderHook(() => useActivityPoll(poll, OPTIONS));
    unmount();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(GAP);
    giveInput();
    setVisibility("visible");
    expect(poll).toHaveBeenCalledTimes(1);
  });
});
