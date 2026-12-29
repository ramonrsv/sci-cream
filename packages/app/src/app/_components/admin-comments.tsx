"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { ActionError } from "@/app/_elements/action-error";
import { CommentModerationButtons } from "@/app/_elements/comment-moderation-buttons";
import { FilterChips } from "@/app/_elements/filter-chips";
import { ListCount } from "@/app/_elements/list-count";
import { Markdown } from "@/app/_elements/markdown";
import { SearchInput } from "@/app/_elements/search-input";
import { SegmentedToggle } from "@/app/_elements/selects/segmented-toggle";
import { COMMENTS_PAGE_SIZE } from "@/lib/admin";
import { COMMENT_DELETION_LABELS, formatRelativeTime } from "@/lib/comments/comments";
import { COMMENT_FLAGS, CommentFlag, type CommentFilter } from "@/lib/comments/filter";
import {
  COMMENT_SUBJECT_TYPES,
  CommentSubjectType,
  commentPath,
  commentSubjectLabel,
  SUBJECT_TYPE_LABELS,
  type CommentSubjectTitles,
} from "@/lib/comments/subject";
import { fetchAllComments } from "@/lib/data/comments";
import type { CommentCountsJson, CommentListJson, ListedCommentJson } from "@/lib/data/comments";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { DATA_ERROR_MESSAGES, type DataError } from "@/lib/result";

/** How long (ms) the search box is left alone before the list follows it. */
const SEARCH_DELAY_MS = 250;

/** What the chip for each mark says. */
const FLAG_LABELS: Record<CommentFlag, string> = {
  [CommentFlag.Reported]: "Reported",
  [CommentFlag.Edited]: "Edited",
  [CommentFlag.Reply]: "Replies",
  [CommentFlag.Deleted]: "Deleted",
};

/** The section toggle's options: both sections, then each by itself. */
const SECTION_OPTIONS = [
  { value: undefined, label: "All" },
  ...COMMENT_SUBJECT_TYPES.map((type) => ({ value: type, label: SUBJECT_TYPE_LABELS[type] })),
];

/**
 * The newest comments that pass `filter`, page by page until there are `count` or no more;
 * `undefined` if refused.
 */
async function fetchNewest(
  filter: CommentFilter,
  count: number,
): Promise<CommentListJson | undefined> {
  const comments: ListedCommentJson[] = [];
  let list: CommentListJson | undefined;
  do {
    const page = await fetchAllComments(filter, list?.next);
    if (!page.ok) return undefined;
    list = page.value;
    comments.push(...list.comments);
  } while (list.next !== undefined && comments.length < count);
  return { ...list, comments };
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

/** The line over the list: how many pass the filter, and unless it names a section, where. */
function CommentCount({
  counts: { matching, total, subjects },
  subjectType,
}: {
  counts: CommentCountsJson;
  subjectType: CommentFilter["subjectType"];
}) {
  const { [CommentSubjectType.Blog]: blog, [CommentSubjectType.Docs]: docs } = subjects;
  const sections = `${blog} on the blog, ${docs} in the docs`;
  return (
    <ListCount
      shown={matching}
      total={total}
      detail={subjectType === undefined ? sections : undefined}
    />
  );
}

/**
 * The comments of every page, newest first, rendered at `/admin/comments`: the text, who wrote it
 * and on which page, whether a report on it is open, and the two ways to take it down.
 *
 * The search, the section and the marks narrow it together, on the server, so they reach every
 * comment and not only those shown. Admin-ness is not decided here, as in `ReportQueue`: the
 * server refuses each fetch and action.
 */
export function AdminComments({ subjectTitles }: { subjectTitles: CommentSubjectTitles }) {
  const router = useRouter();
  const [searchText, setSearchText] = useState("");
  const [subjectType, setSubjectType] = useState<CommentFilter["subjectType"]>(undefined);
  const [flags, setFlags] = useState<CommentFlag[]>([]);
  const [list, setList] = useState<CommentListJson | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<DataError | undefined>(undefined);

  const search = useDebouncedValue(searchText.trim(), SEARCH_DELAY_MS);
  const filter = useMemo(() => ({ search, subjectType, flags }), [search, subjectType, flags]);
  // The filter last asked for: an answer for any other comes too late, and is dropped
  const filterRef = useRef<CommentFilter>(filter);

  const refresh = useCallback(async (count: number) => {
    const asked = filterRef.current;
    const newest = await fetchNewest(asked, count);
    if (filterRef.current !== asked) return;
    setList(newest);
    setMoreError(undefined);
    setLoading(false);
  }, []);

  useEffect(() => {
    filterRef.current = filter;
    void refresh(1);
  }, [filter, refresh]);

  /** Show what an action changed: the comments listed so far, and the rail's count of reports. */
  const refreshAll = async () => {
    await refresh(list?.comments.length ?? 1);
    router.refresh();
  };

  const showMore = async () => {
    const asked = filterRef.current;
    setLoadingMore(true);
    const page = await fetchAllComments(asked, list?.next);
    setLoadingMore(false);
    if (filterRef.current !== asked) return;
    setMoreError(page.ok ? undefined : page.error);
    if (page.ok) setList((shown) => shown && appendPage(shown, page.value));
  };

  const counts = list?.counts;

  return (
    <>
      <div className="mb-3 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <SearchInput
            value={searchText}
            onChange={setSearchText}
            placeholder="Search text or author"
            className="min-w-0 flex-1"
          />
          <SegmentedToggle
            value={subjectType}
            onChange={setSubjectType}
            options={SECTION_OPTIONS}
            ariaLabel="Section"
            surface="raised"
          />
        </div>
        <FilterChips
          options={COMMENT_FLAGS.map((flag) => ({
            value: flag,
            label: FLAG_LABELS[flag],
            count: counts?.flags[flag],
          }))}
          selected={flags}
          onChange={setFlags}
          ariaLabel="Filter by mark"
        />
        {counts && <CommentCount counts={counts} subjectType={subjectType} />}
      </div>
      {list === undefined ? (
        <p className="text-secondary text-sm">
          {loading ? "Loading comments…" : "Comments unavailable."}
        </p>
      ) : list.comments.length === 0 ? (
        <p className="text-secondary text-sm">
          {list.counts.total === 0 ? "No comments yet." : "No comments match."}
        </p>
      ) : (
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
      )}
      <ActionError error={moreError} messages={DATA_ERROR_MESSAGES} />
      {list?.next !== undefined && (
        <button
          type="button"
          onClick={() => void showMore()}
          disabled={loadingMore}
          className="action-button border-brd mt-1 w-full py-2 font-medium"
        >
          Show {Math.min(list.left, COMMENTS_PAGE_SIZE)} more
        </button>
      )}
    </>
  );
}
