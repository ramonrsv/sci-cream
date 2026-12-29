import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useDebouncedValue } from "./use-debounced-value";

describe("useDebouncedValue", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("follows the value only once it stops changing", () => {
    const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 100), {
      initialProps: { value: "" },
    });
    expect(result.current).toBe("");

    rerender({ value: "v" });
    act(() => void vi.advanceTimersByTime(99));
    rerender({ value: "va" });
    act(() => void vi.advanceTimersByTime(99));
    expect(result.current).toBe("");

    act(() => void vi.advanceTimersByTime(1));
    expect(result.current).toBe("va");
  });
});
