"use client";

import { useReportWebVitals } from "next/web-vitals";
import { useEffect } from "react";

import { HYDRATION_MARK } from "@/lib/app-shell";

/**
 * A single Web Vitals metric report produced by Next.js, as far as the app reads it: Next ships
 * its compiled `web-vitals` without types, so `useReportWebVitals` types its metric as `any`
 */
export type Metric = { name: string; value: number; rating: "good" | "needs-improvement" | "poor" };

// Extend Window interface to include our custom property
declare global {
  interface Window {
    __webVitals: Record<string, Metric>;
  }
}

/** Log a Web Vitals metric to the console and expose it on `window.__webVitals` for E2E tests */
const handleWebVitals = (metric: Metric) => {
  console.log(`${metric.name}: ${parseFloat(metric.value.toFixed(2))} (rating: ${metric.rating})`);

  // Expose metrics for E2E testing
  if (typeof window !== "undefined") {
    window.__webVitals[metric.name] = metric;
  }
};

/** Headless component that activates Web Vitals reporting and initializes `window.__webVitals` */
export function WebVitals() {
  useReportWebVitals(handleWebVitals);

  // Initialize the object immediately so tests know it exists
  useEffect(() => {
    if (typeof window !== "undefined" && !window.__webVitals) {
      window.__webVitals = {};
    }

    // This root effect runs just after the initial client commit — an approximate hydration end.
    performance.mark?.(HYDRATION_MARK);
  }, []);

  return null;
}
