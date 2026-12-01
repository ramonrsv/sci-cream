"use client";

import { useSyncExternalStore } from "react";

/** The URL search param that turns on the calculator's grid debug overlay */
export const GRID_DEBUG_PARAM = "grid-debug";

/** Nothing to subscribe to: the param is set by editing the URL, which loads the page anew */
const subscribe = () => () => {};

/** Whether the URL holds {@link GRID_DEBUG_PARAM}, outside production builds */
const getSnapshot = () =>
  process.env.NODE_ENV !== "production" &&
  new URLSearchParams(window.location.search).has(GRID_DEBUG_PARAM);

/** Whether to show the calculator's grid debug overlay; always `false` in production builds */
export function useGridDebug(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
