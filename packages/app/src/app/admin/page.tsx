import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AdminLatestComments } from "@/app/_components/admin-latest-comments";
import { AdminNewPerWeek } from "@/app/_components/admin-new-per-week";
import { AdminOverview } from "@/app/_components/admin-overview";
import { AdminRecentSignUps } from "@/app/_components/admin-recent-sign-ups";
import { getCommentSubjectTitles } from "@/lib/comments/subject-titles";
import { fetchAdminTotals, fetchNewPerWeek, fetchRecentSignUps } from "@/lib/data/admin";
import { fetchAllComments } from "@/lib/data/comments";
import { requireAdmin } from "@/lib/data/support/session";

/** The totals are for admins only, and read afresh on every visit. */
export const dynamic = "force-dynamic";

/** Kept out of search indexes, as the console's other pages are. */
export const metadata: Metadata = { title: "Admin Overview", robots: { index: false } };

/** The admin console's landing page. Not found for anyone else, as with `/admin/reports`. */
export default async function AdminPage() {
  if (!(await requireAdmin())) notFound();

  const [totals, weeks, signUps, comments] = await Promise.all([
    fetchAdminTotals(),
    fetchNewPerWeek(),
    fetchRecentSignUps(),
    fetchAllComments(),
  ]);

  return (
    <>
      <h1 className="text-txt-prim mb-4 text-2xl font-bold">Overview</h1>
      <div className="@container flex flex-col gap-3">
        {totals.ok ? (
          <AdminOverview totals={totals.value} />
        ) : (
          <p className="text-secondary text-sm">Totals unavailable.</p>
        )}
        <div className="grid grid-cols-1 gap-3 @2xl:grid-cols-2">
          {weeks.ok && <AdminNewPerWeek weeks={weeks.value} />}
          {signUps.ok && <AdminRecentSignUps signUps={signUps.value} />}
        </div>
        {comments.ok && (
          <AdminLatestComments
            comments={comments.value.comments}
            subjectTitles={getCommentSubjectTitles()}
          />
        )}
      </div>
    </>
  );
}
