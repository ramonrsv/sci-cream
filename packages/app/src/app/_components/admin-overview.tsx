import { Flag } from "lucide-react";
import Link from "next/link";

import { NEW_WINDOW_DAYS } from "@/lib/admin";
import { formatRelativeTime } from "@/lib/comments/comments";
import type { AdminTotal, AdminTotalsJson } from "@/lib/data/admin";
import { MODERATION_ROUTE } from "@/lib/nav";
import { ADMIN_REPORTS_ICON_SIZE } from "@/lib/styles/sizes";

/** `1,206`, grouped the same whatever the server's locale. */
const formatCount = (count: number) => count.toLocaleString("en");

/** `1 user`, or `61 users`. */
const countOf = (count: number, noun: string) =>
  `${formatCount(count)} ${noun}${count === 1 ? "" : "s"}`;

/** How many rows came lately, as `+38 in 30 days`. */
const recentText = ({ recent }: AdminTotal) => `+${formatCount(recent)} in ${NEW_WINDOW_DAYS} days`;

/** How many reports are open and how old the oldest is, with a link to the queue if any are. */
function OpenReports({ total, oldestAt }: AdminTotalsJson["openReports"]) {
  if (total === 0) {
    return (
      <p className="data-card text-txt-sec flex items-center gap-2.5 px-3.5 py-2.5 text-sm">
        <Flag size={ADMIN_REPORTS_ICON_SIZE} className="shrink-0" aria-hidden />
        No open reports
      </p>
    );
  }

  return (
    <div className="data-card flex items-center gap-2.5 px-3.5 py-2.5 text-sm">
      <Flag size={ADMIN_REPORTS_ICON_SIZE} className="text-warn shrink-0" aria-hidden />
      <p className="min-w-0 flex-1">
        <span className="font-medium">{countOf(total, "open report")}</span>
        {oldestAt !== undefined && (
          <span className="text-txt-sec">
            , oldest <time dateTime={oldestAt}>{formatRelativeTime(oldestAt)}</time>
          </span>
        )}
      </p>
      <Link href={MODERATION_ROUTE} className="standalone-link">
        Review
      </Link>
    </div>
  );
}

/** One total: what is counted, how many there are, and a line on what is behind the number. */
function TotalTile({ label, total, detail }: { label: string; total: number; detail: string }) {
  return (
    <div className="data-card px-3.5 py-2.5">
      <dt className="text-txt-sec text-xs">{label}</dt>
      <dd className="font-mono text-2xl font-semibold">{formatCount(total)}</dd>
      <dd className="text-txt-sec text-xs">{detail}</dd>
    </div>
  );
}

/**
 * The admin console's landing page: what waits on a moderator, then the site's totals.
 *
 * Rendered on the server, so the numbers and the oldest report's age are as of the page load.
 */
export function AdminOverview({ totals }: { totals: AdminTotalsJson }) {
  const { users, recipes, versions, batches, ingredients, comments, openReports } = totals;
  const savedBy = `from ${countOf(ingredients.users, "user")}`;

  return (
    <div className="flex flex-col gap-3">
      <OpenReports {...openReports} />
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
        <TotalTile label="Users" total={users.total} detail={recentText(users)} />
        <TotalTile label="Recipes" total={recipes.total} detail={recentText(recipes)} />
        <TotalTile label="Versions" total={versions.total} detail={recentText(versions)} />
        <TotalTile label="Batches" total={batches.total} detail={recentText(batches)} />
        <TotalTile label="Saved ingredients" total={ingredients.total} detail={savedBy} />
        <TotalTile label="Comments" total={comments.total} detail={recentText(comments)} />
      </dl>
    </div>
  );
}
