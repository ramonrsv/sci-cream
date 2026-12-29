import Link from "next/link";
import type { ReactNode } from "react";

import { Markdown } from "@/app/_elements/markdown";
import { COMMENT_DELETION_LABELS, formatRelativeTime } from "@/lib/comments/comments";
import {
  commentPath,
  commentSubjectLabel,
  type CommentSubjectTitles,
} from "@/lib/comments/subject";
import type { ListedCommentJson } from "@/lib/data/comments";

/**
 * One comment out of its thread, as an item of a list: what the thread would show, and where the
 * comment is. `children` go under the text, for what can be done to it.
 */
export function ListedComment({
  comment,
  subjectTitles,
  children,
}: {
  comment: ListedCommentJson;
  subjectTitles: CommentSubjectTitles;
  children?: ReactNode;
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

      {children}
    </li>
  );
}
