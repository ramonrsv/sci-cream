"use client";

import { ReactNode, useLayoutEffect, useRef } from "react";
import { Search } from "lucide-react";

import { useIsNarrow } from "@/lib/hooks/use-is-narrow";

/** Props for {@link ListDetailShell} */
export interface ListDetailShellProps {
  /** Current search query; the shell renders a controlled input, the consumer owns filtering. */
  query: string;
  /** Called with the new query on every keystroke. */
  onQueryChange: (query: string) => void;
  /** Placeholder text for the search input. */
  searchPlaceholder?: string;
  /** Content rendered to the right of the search input (e.g. source-filter tabs, a New button). */
  toolbarRight?: ReactNode;
  /** Content rendered under the search bar, across the full width (e.g. filter chips). */
  toolbarBelow?: ReactNode;
  /** Content rendered above the list, in its column, that stays put as the list scrolls. */
  listHeader?: ReactNode;
  /**
   * Left-column content: the list items and its own empty state.
   * Mark the current item with `aria-current="true"` to keep it in view.
   */
  list: ReactNode;
  /**
   * Right-column content: the detail panel, or a consumer-supplied empty state.
   * Its root element should be its scroller, for {@link detailKey} to reset.
   */
  detail: ReactNode;
  /** What the detail shows, e.g. an entry's key; on a phone, a new one starts at its top. */
  detailKey?: string;
  /** Which side fills a phone's screen; wider viewports always show both. */
  phoneSide: "list" | "detail";
  /** Content rendered above the search bar on a phone only, e.g. a button back to the detail. */
  phoneListBar?: ReactNode;
  /** Content rendered above the detail on a phone only, e.g. a button back to the list. */
  phoneDetailBar?: ReactNode;
  /** Optional id for the outermost wrapper, for tests/CSS targeting. */
  id?: string;
}

/**
 * Presentational two-column list/detail layout: a search input with an optional toolbar above a
 * scrollable left list and a right detail column. Purely structural — it owns no query, selection,
 * or filtering state; the consumer passes {@link ListDetailShellProps.list} and `detail` as content
 * and controls the search input via `query`/`onQueryChange`. It reads the current item from
 * `aria-current` only to keep it in view.
 *
 * On a phone, below `md`, one side at a time fills the screen under the header: `phoneSide`.
 * It is one render tree at every width: the other side is hidden by CSS, but keeps its layout, so
 * its state and scroll position are there when it comes back, and resizing remounts nothing.
 *
 * Shared by {@link EntitySearch} (browse of embedded + saved entries) and the make-recipe page.
 */
export function ListDetailShell({
  query,
  onQueryChange,
  searchPlaceholder = "Search…",
  toolbarRight,
  toolbarBelow,
  listHeader,
  list,
  detail,
  detailKey,
  phoneSide,
  phoneListBar,
  phoneDetailBar,
  id,
}: ListDetailShellProps) {
  const isNarrow = useIsNarrow();
  const showsDetail = phoneSide === "detail";

  const listRef = useRef<HTMLDivElement>(null);
  const revealedRef = useRef<Element | null>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const shownSideRef = useRef(phoneSide);

  // Keep the current item in view when it changes, e.g. one restored on returning to the page.
  // Comparing elements leaves the list alone on re-renders, after the user has scrolled away.
  useLayoutEffect(() => {
    const list = listRef.current;
    const current = list?.querySelector('[aria-current="true"]') ?? null;
    if (current === revealedRef.current) return;
    revealedRef.current = current;
    if (list && current) revealInList(list, current);
  });

  // The panel is one element for every entry, so another would open wherever the last was left
  useLayoutEffect(() => {
    const panel = detailRef.current?.lastElementChild;
    if (isNarrow && panel) panel.scrollTop = 0;
  }, [isNarrow, detailKey]);

  // Hiding the side that was tapped drops the focus, so carry it over for keyboards and readers
  useLayoutEffect(() => {
    if (shownSideRef.current === phoneSide) return;
    shownSideRef.current = phoneSide;
    if (!isNarrow) return;
    const target = phoneSide === "detail" ? detailRef.current : listRef.current;
    target?.focus({ preventScroll: true });
  }, [isNarrow, phoneSide]);

  return (
    <div
      id={id}
      className={`max-md:page-fill flex flex-col gap-3 max-md:relative ${showsDetail ? "max-md:invisible" : ""}`}
    >
      {phoneBar(isNarrow, phoneListBar)}
      {/* Search bar + optional toolbar; the toolbar wraps below rather than squeezing the input */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-50 flex-1">
          <Search
            size={14}
            className="text-secondary pointer-events-none absolute top-1/2 left-2 -translate-y-1/2"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="table-fillable-input w-full rounded-lg py-1 pr-2 pl-7"
          />
        </div>
        {/* `ml-auto` keeps it pinned right on the row it lands on, first or wrapped. */}
        {toolbarRight && (
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
            {toolbarRight}
          </div>
        )}
      </div>
      {toolbarBelow}

      {/* Two-column layout */}
      <div className="flex flex-col gap-4 max-md:min-h-0 max-md:flex-1 md:h-[75vh] md:flex-row">
        {/* Left: an optional header over the list */}
        <div className="flex min-h-0 flex-1 flex-col gap-1.5 md:w-60 md:flex-none">
          {listHeader}
          <div
            ref={listRef}
            tabIndex={-1}
            className="flex min-h-0 flex-1 scrollbar-gutter-stable flex-col gap-1.5 overflow-y-auto pr-1 outline-none"
          >
            {list}
          </div>
        </div>
        {/* Right: detail panel. On a phone, over the whole shell; wider, as if it had no box */}
        <div
          ref={detailRef}
          tabIndex={-1}
          className={`outline-none max-md:absolute max-md:inset-0 max-md:flex max-md:flex-col max-md:gap-2 md:contents ${showsDetail ? "max-md:visible" : "max-md:invisible"}`}
        >
          {phoneBar(isNarrow, phoneDetailBar)}
          {detail}
        </div>
      </div>
    </div>
  );
}

/**
 * `bar` where the viewport is narrow. The page is served as if it always were, so until the first
 * render in the browser, `md:hidden` is what keeps the bar off a wider one.
 */
function phoneBar(isNarrow: boolean, bar: ReactNode) {
  return isNarrow && bar ? <div className="md:hidden">{bar}</div> : null;
}

/** Scroll `list` to centre `item` when any of it is out of view; a visible one stays put. */
function revealInList(list: HTMLElement, item: Element) {
  const view = list.getBoundingClientRect();
  const box = item.getBoundingClientRect();
  if (box.top >= view.top && box.bottom <= view.bottom) return;
  list.scrollTop += box.top - view.top - (list.clientHeight - box.height) / 2;
}
