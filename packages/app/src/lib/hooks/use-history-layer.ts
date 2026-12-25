"use client";

import { useCallback, useSyncExternalStore } from "react";

/** Where a history entry's state names the layer open on it. */
const LAYER_STATE_KEY = "sciCreamLayer";

/** Subscribers to tell of a layer opening, since `pushState` fires no event. */
const listeners = new Set<() => void>();

/** Whether a close has gone back but not landed yet, so a double tap doesn't go back twice. */
let closing = false;

/** The layer open on the current history entry, if any. */
function currentLayer(): unknown {
  return (window.history.state as Record<string, unknown> | null)?.[LAYER_STATE_KEY];
}

/** Watch for the open layer changing, by Back, Forward or a layer opening. */
function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("popstate", onChange);
  };
}

/**
 * Close whichever layer is open, by going back to the history entry under it.
 * Reports whether there was one, for a link to its own page to do this instead of navigating.
 */
export function closeHistoryLayer(): boolean {
  if (currentLayer() === undefined) return false;
  if (!closing) {
    closing = true;
    window.addEventListener("popstate", () => (closing = false), { once: true });
    window.history.back();
  }
  return true;
}

/** A layer over a page, as {@link useHistoryLayer} returns it. */
export interface HistoryLayer {
  isOpen: boolean;
  open: () => void;
  close: () => void;
}

/**
 * A screen that opens over a page and that the browser's own Back closes, like a phone app's.
 *
 * Opening adds a history entry with the same URL, marked in its state; the layer is open while the
 * current entry carries the mark. So Back closes it, leaving the page as it was, and going Back to
 * the page from elsewhere finds the layer as it was left, while a link to the page finds it closed.
 */
export function useHistoryLayer(name: string): HistoryLayer {
  const isOpen = useSyncExternalStore(
    subscribe,
    () => currentLayer() === name,
    () => false,
  );

  const open = useCallback(() => {
    if (currentLayer() === name) return;
    window.history.pushState({ [LAYER_STATE_KEY]: name }, "");
    listeners.forEach((notify) => notify());
  }, [name]);

  const close = useCallback(() => {
    if (currentLayer() === name) closeHistoryLayer();
  }, [name]);

  return { isOpen, open, close };
}
