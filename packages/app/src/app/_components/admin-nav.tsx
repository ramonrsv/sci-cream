"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import { RailNav } from "@/app/_elements/rail-nav";
import { ADMIN_NAV_ITEM, ADMIN_PAGES, MODERATION_ROUTE } from "@/lib/nav";

/** How many reports are open, in a pill at the end of its row; nothing when none are. */
function OpenReportCount({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span className="nav-count">
      {count.toLocaleString("en")}
      <span className="sr-only"> unresolved</span>
    </span>
  );
}

/**
 * The admin console's pages: a rail beside the page at `md+`, a collapsible bar above it below.
 *
 * `openReports` shows beside Reports, and on the bar, which hides Reports until it is opened.
 */
export function AdminNav({ openReports }: { openReports: number }) {
  const pathname = usePathname();
  const router = useRouter();

  // The count is the layout's, which Next keeps as it was between pages and on Back, whatever has
  // been reported or resolved since. So each page opened has the server count again.
  useEffect(() => {
    router.refresh();
  }, [pathname, router]);

  return (
    <RailNav
      label={ADMIN_NAV_ITEM.label}
      toggleLabel="Admin sections"
      toggleEnd={<OpenReportCount count={openReports} />}
    >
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
              {href === MODERATION_ROUTE && <OpenReportCount count={openReports} />}
            </Link>
          </li>
        );
      })}
    </RailNav>
  );
}
