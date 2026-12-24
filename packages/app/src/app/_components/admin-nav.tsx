"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { RailNav } from "@/app/_elements/rail-nav";
import { ADMIN_NAV_ITEM, ADMIN_PAGES } from "@/lib/nav";

/** The admin console's pages: a rail beside the page at `md+`, a collapsible bar above it below. */
export function AdminNav() {
  const pathname = usePathname();

  return (
    <RailNav label={ADMIN_NAV_ITEM.label} toggleLabel="Admin sections">
      {ADMIN_PAGES.map(({ href, label }) => {
        const current = pathname === href;
        return (
          <li key={href}>
            <Link
              href={href}
              aria-current={current ? "page" : undefined}
              className={`sidebar-item ${current ? "sidebar-item-active" : ""} gap-2 px-2`}
            >
              {label}
            </Link>
          </li>
        );
      })}
    </RailNav>
  );
}
