import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AdminComments } from "@/app/_components/admin-comments";
import { getCommentSubjectTitles } from "@/lib/comments/subject-titles";
import { requireAdmin } from "@/lib/data/support/session";

/** Who may see the list depends on the session, so the page is never cacheable. */
export const dynamic = "force-dynamic";

/** Kept out of search indexes, as the rest of the console is. */
export const metadata: Metadata = { title: "All Comments", robots: { index: false } };

/**
 * Every page's comments in one list, for admins only.
 *
 * Non-admins get `notFound()` rather than a refusal, so the route does not confirm it exists.
 */
export default async function AdminCommentsPage() {
  if (!(await requireAdmin())) notFound();

  return (
    <>
      <h1 className="text-txt-prim mb-4 text-2xl font-bold">Comments</h1>
      <AdminComments subjectTitles={getCommentSubjectTitles()} />
    </>
  );
}
