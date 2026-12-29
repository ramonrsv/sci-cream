"use client";

import { useEffect, useRef } from "react";

/** Options for {@link useActivityPoll} */
export interface ActivityPollOptions {
  /** Whether to poll at all; with `false` no timer or listener is set, as when signed out */
  enabled: boolean;
  /** Milliseconds between polls while the user is active */
  intervalMs: number;
  /** Milliseconds without input after which the user counts as idle and polling stops */
  idleMs: number;
  /** Fewest milliseconds between polls, so that focus and visibility firing together poll once */
  minGapMs: number;
  /**
   * Changes when the user navigates, such as the pathname. A new value counts as activity, and
   * polls at once if the last poll is at least `minGapMs` old.
   */
  navigationKey?: unknown;
}

/** The input that counts as the user being active on the page */
const ACTIVITY_EVENTS = ["pointerdown", "pointermove", "keydown", "scroll", "touchstart"] as const;

/**
 * Call `poll` now and then while the user is using the page, and not while they aren't.
 *
 * It polls on mount, then every `intervalMs` while the tab is visible and the user has given some
 * input within the last `idleMs`. The timer stops when the tab is hidden or the user goes idle, so
 * a forgotten tab makes no requests. It polls again, and restarts the timer, when the tab shows,
 * the window gains focus, the user gives input after going idle, or `navigationKey` changes.
 *
 * `poll` may change between renders; the latest one is called.
 */
export function useActivityPoll(poll: () => void, options: ActivityPollOptions): void {
  const { enabled, intervalMs, idleMs, minGapMs, navigationKey } = options;

  const pollRef = useRef(poll);
  useEffect(() => {
    pollRef.current = poll;
  }, [poll]);

  // Shared between the effects: the time of the last input and of the last poll.
  const lastActivityRef = useRef(0);
  const lastPollRef = useRef(-Infinity);
  const wakeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!enabled) return;

    let timer: ReturnType<typeof setTimeout> | null = null;

    const isIdle = () => Date.now() - lastActivityRef.current >= idleMs;

    const stop = () => {
      if (timer !== null) clearTimeout(timer);
      timer = null;
    };

    const schedule = () => {
      stop();
      timer = setTimeout(tick, intervalMs);
    };

    const pollNow = () => {
      lastPollRef.current = Date.now();
      pollRef.current();
    };

    /** On a tick, poll only while someone is there to see it; otherwise let the timer lapse. */
    function tick() {
      timer = null;
      if (document.visibilityState === "hidden" || isIdle()) return;
      pollNow();
      schedule();
    }

    // The user is back: poll unless one went out moments ago, and keep polling from now.
    const wake = () => {
      lastActivityRef.current = Date.now();
      if (document.visibilityState === "hidden") return;
      if (Date.now() - lastPollRef.current >= minGapMs) pollNow();
      schedule();
    };
    wakeRef.current = wake;

    const onActivity = () => {
      const wasStopped = timer === null;
      lastActivityRef.current = Date.now();
      if (wasStopped) wake();
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") stop();
      else wake();
    };

    for (const type of ACTIVITY_EVENTS) {
      window.addEventListener(type, onActivity, { passive: true, capture: true });
    }
    window.addEventListener("focus", wake);
    document.addEventListener("visibilitychange", onVisibilityChange);

    wake();

    return () => {
      stop();
      wakeRef.current = null;
      for (const type of ACTIVITY_EVENTS) {
        window.removeEventListener(type, onActivity, { capture: true });
      }
      window.removeEventListener("focus", wake);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [enabled, intervalMs, idleMs, minGapMs]);

  // A navigation is activity too. The first run is the mount, which the effect above polls for.
  const firstNavigationRef = useRef(true);
  useEffect(() => {
    if (firstNavigationRef.current) {
      firstNavigationRef.current = false;
      return;
    }
    wakeRef.current?.();
  }, [navigationKey]);
}
