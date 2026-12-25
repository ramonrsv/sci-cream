import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";

import { closeHistoryLayer, useHistoryLayer } from "./use-history-layer";

/** Go back as the browser's Back does, and wait for it to land. */
async function goBack() {
  await act(async () => {
    const landed = new Promise((resolve) =>
      window.addEventListener("popstate", resolve, { once: true }),
    );
    window.history.back();
    await landed;
  });
}

describe("useHistoryLayer", () => {
  beforeEach(() => {
    window.history.pushState(null, "", "/");
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("opens on a history entry of its own, with the page's URL", () => {
    const { result } = renderHook(() => useHistoryLayer("entry"));
    const { href } = window.location;
    const { length } = window.history;
    expect(result.current.isOpen).toBe(false);

    act(() => result.current.open());

    expect(result.current.isOpen).toBe(true);
    expect(window.history.length).toBe(length + 1);
    expect(window.location.href).toBe(href);
  });

  it("adds no second history entry when already open", () => {
    const { result } = renderHook(() => useHistoryLayer("entry"));
    act(() => result.current.open());
    const { length } = window.history;

    act(() => result.current.open());

    expect(window.history.length).toBe(length);
  });

  it("is closed by the browser's Back", async () => {
    const { result } = renderHook(() => useHistoryLayer("entry"));
    act(() => result.current.open());

    await goBack();

    expect(result.current.isOpen).toBe(false);
  });

  it("closes by going back, once however often it is asked", async () => {
    const { result } = renderHook(() => useHistoryLayer("entry"));
    act(() => result.current.open());
    const back = vi.spyOn(window.history, "back");

    act(() => {
      result.current.close();
      result.current.close();
    });

    await waitFor(() => expect(result.current.isOpen).toBe(false));
    act(() => result.current.close());
    expect(back).toHaveBeenCalledTimes(1);
  });

  it("is still open for a page mounted again on the same history entry, as after Back", () => {
    const first = renderHook(() => useHistoryLayer("entry"));
    act(() => first.result.current.open());
    first.unmount();

    expect(renderHook(() => useHistoryLayer("entry")).result.current.isOpen).toBe(true);
  });

  it("leaves another page's layer alone", () => {
    const { result } = renderHook(() => ({ a: useHistoryLayer("a"), b: useHistoryLayer("b") }));
    const back = vi.spyOn(window.history, "back");

    act(() => result.current.a.open());
    act(() => result.current.b.close());

    expect(result.current.a.isOpen).toBe(true);
    expect(result.current.b.isOpen).toBe(false);
    expect(back).not.toHaveBeenCalled();
  });
});

describe("closeHistoryLayer", () => {
  beforeEach(() => {
    window.history.pushState(null, "", "/");
  });

  afterEach(cleanup);

  it("closes whichever layer is open, and reports whether there was one", async () => {
    const { result } = renderHook(() => useHistoryLayer("entry"));
    expect(closeHistoryLayer()).toBe(false);

    act(() => result.current.open());
    expect(closeHistoryLayer()).toBe(true);

    await waitFor(() => expect(result.current.isOpen).toBe(false));
  });
});
