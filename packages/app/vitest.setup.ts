import { vi } from "vitest";

import {
  SEARCH_PICKER_LIST_MAX_HEIGHT_PX,
  SEARCH_PICKER_OPTION_HEIGHT_PX,
} from "@/lib/styles/sizes";

/**
 * Mock implementation of `ResizeObserver`, which jsdom does not provide but Headless UI v2 needs to
 * anchor the `Select`/`Listbox` popups. Shared across all component tests via `setupFiles`.
 *
 * Assigned rather than stubbed with `vi.stubGlobal`, so a test's `vi.unstubAllGlobals()` (as after
 * stubbing the clipboard) keeps it for the tests after it, such as those that open a `Combobox`.
 */
class ResizeObserverMock {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}

globalThis.ResizeObserver = ResizeObserverMock;

/**
 * jsdom lays nothing out, so every element is 0 px tall. A search picker's list is virtual and
 * renders only the options that fit in its height, which would then go wrong. Give the lists and
 * their options the heights they have in a browser, so the options in view render as there.
 */
const heightsByTestId: Record<string, number> = {
  "ingredient-picker-options": SEARCH_PICKER_LIST_MAX_HEIGHT_PX,
  "ingredient-picker-option": SEARCH_PICKER_OPTION_HEIGHT_PX,
  "recipe-picker-options": SEARCH_PICKER_LIST_MAX_HEIGHT_PX,
  "recipe-picker-option": SEARCH_PICKER_OPTION_HEIGHT_PX,
};

for (const property of ["clientHeight", "offsetHeight"] as const) {
  const prototype = property === "clientHeight" ? Element.prototype : HTMLElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(prototype, property)!;
  Object.defineProperty(prototype, property, {
    configurable: true,
    get(this: Element) {
      return heightsByTestId[this.getAttribute("data-testid") ?? ""] ?? descriptor.get!.call(this);
    },
  });
}
