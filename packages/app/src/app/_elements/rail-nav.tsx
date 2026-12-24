"use client";

import { type MouseEvent, type ReactNode, useId, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";

import { RAIL_NAV_ICON_SIZE } from "@/lib/styles/sizes";

interface Props {
  /** The nav landmark's name. */
  label: string;
  /** The text of the toggle that opens the list below `md`. */
  toggleLabel: string;
  /** What ends the toggle's row, such as a count from an entry the closed list hides. */
  toggleEnd?: ReactNode;
  /** Box overrides for `.doc-toc`, such as a wider rail. */
  className?: string;
  /** The list's `<li>` entries. */
  children: ReactNode;
}

/**
 * The navigation beside a `.doc-shell` page: a rail at `md+`, a collapsible bar above the page
 * below that, which closes once a link in it is followed.
 */
export function RailNav({ label, toggleLabel, toggleEnd, className = "", children }: Props) {
  const [open, setOpen] = useState(false);
  const listId = useId();

  // Delegated, so entries rendered on the server close the bar without a handler of their own
  const closeOnLink = (event: MouseEvent<HTMLUListElement>) => {
    if (event.target instanceof Element && event.target.closest("a")) setOpen(false);
  };

  return (
    <nav aria-label={label} className={`doc-toc ${className}`}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen(!open)}
        className="text-txt-prim hover:bg-hov flex w-full items-center gap-2 rounded-lg p-2 text-sm font-medium md:hidden"
      >
        {open ? (
          <ChevronDown size={RAIL_NAV_ICON_SIZE} />
        ) : (
          <ChevronRight size={RAIL_NAV_ICON_SIZE} />
        )}
        <span>{toggleLabel}</span>
        {toggleEnd}
      </button>
      <ul
        id={listId}
        onClick={closeOnLink}
        className={`flex-col gap-0.5 ${open ? "flex max-h-[60vh] overflow-y-auto" : "hidden"} md:flex md:max-h-none md:overflow-visible`}
      >
        {children}
      </ul>
    </nav>
  );
}
