"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { ActionError } from "@/app/_elements/action-error";
import { CommentModerationButtons } from "@/app/_elements/comment-moderation-buttons";
import { Markdown } from "@/app/_elements/markdown";
import { COMMENT_DELETION_LABELS, formatRelativeTime } from "@/lib/comments/comments";
import {
  commentPath,
  commentSubjectLabel,
  type CommentSubjectTitles,
} from "@/lib/comments/subject";
import { fetchAllComments } from "@/lib/data/comments";
import type { CommentListJson, ListedCommentJson } from "@/lib/data/comments";
import { DATA_ERROR_MESSAGES, type DataError } from "@/lib/result";

/** The newest comments, page by page until there are `count` or no more; `undefined` if refused. */
async function fetchNewest(count: number): Promise<CommentListJson | undefined> {
  const comments: ListedCommentJson[] = [];
  let next: number | undefined;
  do {
    const page = await fetchAllComments(next);
    if (!page.ok) return undefined;
    comments.push(...page.value.comments);
    next = page.value.next;
  } while (next !== undefined && comments.length < count);
  return { comments, next };
}

/** `list` with the page after it added, less what a refresh since the request already listed. */
function appendPage(list: CommentListJson, page: CommentListJson): CommentListJson {
  const last = list.comments.at(-1)?.id ?? Infinity;
  return { ...page, comments: [...list.comments, ...page.comments.filter(({ id }) => id < last)] };
}

/** One comment out of its thread: what the thread would show, and where the comment is. */
function ListedComment({
  comment,
  subjectTitles,
  onModerated,
}: {
  comment: ListedCommentJson;
  subjectTitles: CommentSubjectTitles;
  onModerated: () => Promise<void>;
}) {
  const subject = { type: comment.subjectType, key: comment.subjectKey };

  return (
    <li className="comment-card" data-testid={`comment-${comment.id}`}>
      <div className="comment-meta">
        <span className="text-txt-prim font-medium">{comment.authorDisplayName}</span>
        <time dateTime={comment.createdAt}>{formatRelativeTime(comment.createdAt)}</time>
        {comment.updatedAt !== undefined && <span title={comment.updatedAt}>(edited)</span>}
        {comment.replyTo !== undefined && <span>in reply to {comment.replyTo}</span>}
        <span>
          on{" "}
          <Link href={commentPath(subject, comment.id)} className="standalone-link">
            {commentSubjectLabel(subject, subjectTitles)}
          </Link>
        </span>
        {comment.reported && <span className="reported-tag">Reported</span>}
      </div>

      {comment.deletion === undefined ? (
        <Markdown text={comment.body} />
      ) : (
        <p className="text-secondary text-sm italic">{COMMENT_DELETION_LABELS[comment.deletion]}</p>
      )}

      <div className="mt-2 flex gap-2 text-xs">
        <CommentModerationButtons comment={comment} onDone={onModerated} />
      </div>
    </li>
  );
}

/**
 * The comments of every page, newest first, rendered at `/admin/comments`: the text, who wrote it
 * and on which page, whether a report on it is open, and the two ways to take it down.
 *
 * Admin-ness is not decided here, as in `ReportQueue`: the server refuses each fetch and action.
 */
export function AdminComments({ subjectTitles }: { subjectTitles: CommentSubjectTitles }) {
  const router = useRouter();
  const [list, setList] = useState<CommentListJson | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<DataError | undefined>(undefined);

  // Memoized for the mount effect, which a fresh identity each render would re-fire in a loop.
  const refresh = useCallback(async (count: number) => {
    setList(await fetchNewest(count));
    setLoading(false);
  }, []);

  // The refresh callback sets state only after awaiting its fetch, not synchronously here.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    void refresh(1);
  }, [refresh]);
  /* eslint-enable react-hooks/set-state-in-effect */

  if (loading) return <p className="text-secondary text-sm">Loading comments…</p>;
  if (list === undefined) return <p className="text-secondary text-sm">Comments unavailable.</p>;
  if (list.comments.length === 0) return <p className="text-secondary text-sm">No comments yet.</p>;

  /** Show what an action changed: the comments listed so far, and the rail's count of reports. */
  const refreshAll = async () => {
    await refresh(list.comments.length);
    router.refresh();
  };

  const showMore = async () => {
    setLoadingMore(true);
    const page = await fetchAllComments(list.next);
    setMoreError(page.ok ? undefined : page.error);
    if (page.ok) setList((shown) => shown && appendPage(shown, page.value));
    setLoadingMore(false);
  };

  return (
    <>
      <ul className="flex flex-col gap-3">
        {list.comments.map((comment) => (
          <ListedComment
            key={comment.id}
            comment={comment}
            subjectTitles={subjectTitles}
            onModerated={refreshAll}
          />
        ))}
      </ul>
      <ActionError error={moreError} messages={DATA_ERROR_MESSAGES} />
      {list.next !== undefined && (
        <button
          type="button"
          onClick={() => void showMore()}
          disabled={loadingMore}
          className="action-button border-brd mt-1 w-full py-2 font-medium"
        >
          Show more
        </button>
      )}
    </>
  );
}
