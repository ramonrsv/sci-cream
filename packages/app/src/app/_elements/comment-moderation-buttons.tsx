"use client";

import type { CommentJson } from "@/lib/comments/comments";
import { deleteComment, purgeComment } from "@/lib/data/comments";

/**
 * An admin's two ways to take a comment down, each behind a confirmation; `onDone` follows either.
 *
 * Delete and purge are not degrees of the same thing. Delete is what the author could have done,
 * leaving a tombstone where the comment sat if anything replied to it; purge takes the row, its
 * replies, and every report filed against them, and is the only way a thread ever fully goes.
 */
export function CommentModerationButtons({
  comment,
  onDone,
}: {
  comment: Pick<CommentJson, "id" | "deletion">;
  onDone: () => Promise<void>;
}) {
  const handleDelete = async () => {
    if (!window.confirm("Delete this comment? This cannot be undone.")) return;
    await deleteComment(comment.id);
    await onDone();
  };

  const handlePurge = async () => {
    const warning =
      "Purge this comment? Its replies and every report filed against them go too. " +
      "This cannot be undone.";
    if (!window.confirm(warning)) return;
    await purgeComment(comment.id);
    await onDone();
  };

  return (
    <>
      {comment.deletion === undefined && (
        <button type="button" onClick={() => void handleDelete()} className="comment-action">
          Delete comment
        </button>
      )}
      {/* Offered on a tombstone too — clearing those is the whole reason purging exists. */}
      <button type="button" onClick={() => void handlePurge()} className="comment-action">
        Purge comment
      </button>
    </>
  );
}
