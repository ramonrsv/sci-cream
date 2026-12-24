import { describe, it, expect, afterEach, vi } from "vitest";
import { renderHook } from "@testing-library/react";

import { MD_MEDIA_QUERY } from "@/lib/styles/sizes";
import { useIsNarrow } from "./use-is-narrow";

/** Stub `matchMedia` so every query resolves to `matches`, returning the stub. */
function stubMatchMedia(matches: boolean) {
  const matchMedia = vi
    .fn()
    .mockReturnValue({
      matches,
      media: "",
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    });
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: matchMedia,
  });
  return matchMedia;
}

describe("useIsNarrow", () => {
  afterEach(() => {
    Reflect.deleteProperty(window, "matchMedia");
  });

  it("is the complement of the `md` query", () => {
    const matchMedia = stubMatchMedia(true); // viewport is at least `md`
    const { result } = renderHook(() => useIsNarrow());
    expect(result.current).toBe(false);
    expect(matchMedia).toHaveBeenCalledWith(MD_MEDIA_QUERY);
  });

  it("is true when the viewport is below `md`", () => {
    stubMatchMedia(false);
    const { result } = renderHook(() => useIsNarrow());
    expect(result.current).toBe(true);
  });

  it("defaults to true (narrow) when matchMedia is unavailable", () => {
    const { result } = renderHook(() => useIsNarrow());
    expect(result.current).toBe(true);
  });
});
