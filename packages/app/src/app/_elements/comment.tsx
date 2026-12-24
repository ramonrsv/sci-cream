"use client";

import { Markdown } from "@/app/_elements/markdown";
import {
  COMMENT_DELETION_LABELS,
  formatRelativeTime,
  type CommentJson,
} from "@/lib/comments/comments";
import { commentAnchor } from "@/lib/comments/subject";

/** Which actions to offer on a comment; the thread decides, this element only renders. */
export interface CommentActions {
  onReply?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onReport?: () => void;
}

/**
 * One comment: author, relative timestamp, an edited marker, the rendered body, and whichever
 * actions the thread passed, on a card a link can point at. Purely presentational — every decision
 * about who may do what is made upstream (and again on the server, which is what enforces it).
 *
 * A tombstone offers no actions and has no body to render, that text having been blanked at
 * deletion. It reads `[deleted]` where the author withdrew it, `[removed]` where a moderator did.
 */
export function CommentItem({
  comment,
  actions = {},
  children,
}: {
  comment: CommentJson;
  actions?: CommentActions;
  /** Slot under the comment for the thread's reply or edit composer. */
  children?: React.ReactNode;
}) {
  const { onReply, onEdit, onDelete, onReport } = comment.deletion === undefined ? actions : {};
  const hasActions = onReply ?? onEdit ?? onDelete ?? onReport;

  return (
    <div
      id={commentAnchor(comment.id)}
      className="comment-card"
      data-testid={`comment-${comment.id}`}
    >
      <div className="comment-meta">
        <span className="text-txt-prim font-medium">{comment.authorDisplayName}</span>
        <time dateTime={comment.createdAt}>{formatRelativeTime(comment.createdAt)}</time>
        {comment.updatedAt !== undefined && <span title={comment.updatedAt}>(edited)</span>}
      </div>

      {comment.deletion === undefined ? (
        <Markdown text={comment.body} />
      ) : (
        <p className="text-secondary text-sm italic">{COMMENT_DELETION_LABELS[comment.deletion]}</p>
      )}

      {hasActions && (
        <div className="mt-1 flex gap-2 text-xs">
          {onReply && (
            <button type="button" onClick={onReply} className="comment-action">
              Reply
            </button>
          )}
          {onEdit && (
            <button type="button" onClick={onEdit} className="comment-action">
              Edit
            </button>
          )}
          {onReport && (
            <button type="button" onClick={onReport} className="comment-action">
              Report
            </button>
          )}
          {/* Destructive last, per the toolbar convention. */}
          {onDelete && (
            <button type="button" onClick={onDelete} className="comment-action">
              Delete
            </button>
          )}
        </div>
      )}

      {children}
    </div>
  );
}
