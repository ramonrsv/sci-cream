import { vi } from "vitest";

import { MD_MEDIA_QUERY } from "@/lib/styles/sizes";

/**
 * Stub `matchMedia` as a viewport at least `md` wide has it. jsdom has none, which reads as a
 * phone. Undo it with {@link unstubWideViewport} after each test.
 */
export function stubWideViewport() {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn((query: string) => ({
      matches: query === MD_MEDIA_QUERY,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
}

/** Drop {@link stubWideViewport}'s `matchMedia`, back to jsdom's default, a phone. */
export function unstubWideViewport() {
  Reflect.deleteProperty(window, "matchMedia");
}
