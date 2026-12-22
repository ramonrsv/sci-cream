"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";

import { UNTRACKED_PARAM } from "@/lib/app-shell";
import { getLocalStorage, removeLocalStorage, setLocalStorage } from "@/lib/local-storage";
import { STORAGE_KEYS } from "@/lib/storage-keys";

/**
 * Drops an event, the `null` both packages' `beforeSend` cancels on, from an untracked visit:
 * by an automated browser, such as CI's checks against production, by a user who opts out, or to
 * a URL with {@link UNTRACKED_PARAM}.
 */
function skipUntracked<E extends { url: string }>(event: E): E | null {
  const optedOut = getLocalStorage<boolean>(STORAGE_KEYS.trackingOptOut) === true;
  const hasParam = new URL(event.url).searchParams.has(UNTRACKED_PARAM);
  return navigator.webdriver || optedOut || hasParam ? null : event;
}

/**
 * Vercel's Web Analytics and Speed Insights, which leave out untracked visits.
 * The opt-out flag follows the signed-in user's, and stays as last seen while the session loads.
 */
export function VercelInsights() {
  const { data: session, status } = useSession();
  const optedOut = session?.user?.trackingOptOut === true;

  useEffect(() => {
    if (status === "loading") return;
    if (optedOut) setLocalStorage(STORAGE_KEYS.trackingOptOut, true);
    else removeLocalStorage(STORAGE_KEYS.trackingOptOut);
  }, [status, optedOut]);

  return (
    <>
      <Analytics beforeSend={skipUntracked} />
      <SpeedInsights beforeSend={skipUntracked} />
    </>
  );
}
