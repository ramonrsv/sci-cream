"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { CommentModerationButtons } from "@/app/_elements/comment-moderation-buttons";
import { Markdown } from "@/app/_elements/markdown";
import { COMMENT_DELETION_LABELS, formatRelativeTime } from "@/lib/comments/comments";
import { commentPath } from "@/lib/comments/subject";
import { fetchOpenReports, resolveReport } from "@/lib/data/comments";
import type { OpenReportJson } from "@/lib/data/comments";

/**
 * The open-report queue rendered at `/admin/reports`: who reported what, why, the reported body,
 * a link to it in its thread, and the three ways to close it out — resolve the report, delete the
 * comment, or purge it. {@link CommentModerationButtons} tells those last two apart.
 *
 * Admin-ness is not decided here. The page 404s for non-admins before this mounts, and every
 * action re-checks the session server-side; this component would simply get an empty list.
 */
export function ReportQueue() {
  const router = useRouter();
  const [reports, setReports] = useState<OpenReportJson[] | undefined>(undefined);
  const [loading, setLoading] = useState(true);

  // The one memoized callback here: the mount effect depends on it, and a fresh identity each
  // render would re-fire the effect, whose own setState would spin that into a fetch loop.
  const refresh = useCallback(async () => {
    const result = await fetchOpenReports();
    setReports(result.ok ? result.value : undefined);
    setLoading(false);
  }, []);

  // The refresh callback sets state only after awaiting its fetch, not synchronously here.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    void refresh();
  }, [refresh]);
  /* eslint-enable react-hooks/set-state-in-effect */

  /** Show what an action changed: the queue here, and the rail's count of it, from the server. */
  const refreshAll = async () => {
    await refresh();
    router.refresh();
  };

  const handleResolve = async (report: OpenReportJson) => {
    await resolveReport(report.commentId, report.reporterId);
    await refreshAll();
  };

  if (loading) return <p className="text-secondary text-sm">Loading reports…</p>;
  if (reports === undefined) return <p className="text-secondary text-sm">Reports unavailable.</p>;
  if (reports.length === 0) return <p className="text-secondary text-sm">No open reports.</p>;

  return (
    <ul className="flex flex-col gap-3">
      {reports.map((report) => (
        <li
          key={`${report.commentId}:${report.reporterId}`}
          className="comment-card"
          data-testid={`report-${report.commentId}-${report.reporterId}`}
        >
          <div className="comment-meta">
            <span className="text-txt-prim font-medium">{report.reporterDisplayName}</span>
            <span>reported</span>
            <time dateTime={report.createdAt}>{formatRelativeTime(report.createdAt)}</time>
          </div>

          {report.reason !== undefined && (
            <p className="text-secondary mt-1 text-sm">Reason: {report.reason}</p>
          )}

          {report.comment === undefined ? (
            <p className="text-secondary mt-2 text-sm italic">
              The reported comment has already been deleted.
            </p>
          ) : (
            <div className="comment-replies mt-2">
              <div className="comment-meta">
                <span className="text-txt-prim font-medium">
                  {report.comment.authorDisplayName}
                </span>
                <Link
                  href={commentPath(
                    { type: report.comment.subjectType, key: report.comment.subjectKey },
                    report.commentId,
                  )}
                  className="standalone-link"
                >
                  {report.comment.subjectType}/{report.comment.subjectKey}
                </Link>
              </div>
              {report.comment.deletion === undefined ? (
                <Markdown text={report.comment.body} />
              ) : (
                <p className="text-secondary text-sm italic">
                  {COMMENT_DELETION_LABELS[report.comment.deletion]}
                </p>
              )}
            </div>
          )}

          {/* Destructive last, per the toolbar convention. */}
          <div className="mt-2 flex gap-2 text-xs">
            <button
              type="button"
              onClick={() => void handleResolve(report)}
              className="comment-action"
            >
              Resolve
            </button>
            {report.comment !== undefined && (
              <CommentModerationButtons comment={report.comment} onDone={refreshAll} />
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
