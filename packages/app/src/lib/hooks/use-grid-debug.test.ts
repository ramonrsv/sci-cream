import { describe, it, expect, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";

import { GRID_DEBUG_PARAM, useGridDebug } from "./use-grid-debug";

describe("useGridDebug", () => {
  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it("is true when the URL holds the param", () => {
    window.history.replaceState(null, "", `/calculator?${GRID_DEBUG_PARAM}`);
    expect(renderHook(() => useGridDebug()).result.current).toBe(true);
  });

  it("is false without the param", () => {
    window.history.replaceState(null, "", "/calculator?other");
    expect(renderHook(() => useGridDebug()).result.current).toBe(false);
  });
});
