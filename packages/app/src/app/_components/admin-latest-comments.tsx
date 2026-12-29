import Link from "next/link";

import { ListedComment } from "@/app/_elements/listed-comment";
import type { CommentSubjectTitles } from "@/lib/comments/subject";
import type { ListedCommentJson } from "@/lib/data/comments";
import { ADMIN_COMMENTS_ROUTE } from "@/lib/nav";

/** The newest `comments`, with a link to the list of them all, where they can be taken down. */
export function AdminLatestComments({
  comments,
  subjectTitles,
}: {
  comments: ListedCommentJson[];
  subjectTitles: CommentSubjectTitles;
}) {
  return (
    <section aria-labelledby="latest-comments">
      <div className="mt-1 mb-2 flex items-baseline justify-between gap-2 text-sm">
        <h2 id="latest-comments" className="font-semibold">
          Latest comments
        </h2>
        <Link href={ADMIN_COMMENTS_ROUTE} className="standalone-link">
          See all
        </Link>
      </div>
      {comments.length === 0 ? (
        <p className="text-secondary text-sm">No comments yet.</p>
      ) : (
        <ul>
          {comments.map((comment) => (
            <ListedComment key={comment.id} comment={comment} subjectTitles={subjectTitles} />
          ))}
        </ul>
      )}
    </section>
  );
}
