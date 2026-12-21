"use client";

import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";

import { getLocalStorage } from "@/lib/local-storage";
import { STORAGE_KEYS } from "@/lib/storage-keys";

/**
 * Drops an event, the `null` both packages' `beforeSend` cancels on, from an untracked visit:
 * an automated browser, such as CI's checks against production, or one that opts out.
 */
function skipUntracked<E>(event: E): E | null {
  const optedOut = getLocalStorage<boolean>(STORAGE_KEYS.trackingOptOut) === true;
  return navigator.webdriver || optedOut ? null : event;
}

/** Vercel's Web Analytics and Speed Insights, which leave out untracked visits */
export function VercelInsights() {
  return (
    <>
      <Analytics beforeSend={skipUntracked} />
      <SpeedInsights beforeSend={skipUntracked} />
    </>
  );
}
