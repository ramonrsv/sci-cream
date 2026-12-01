import type { BlogAuthor } from "@/lib/blog";

interface Props {
  author: BlogAuthor;
  /** Publication date, `YYYY-MM-DD`. */
  date?: string;
  /** Last substantive revision, `YYYY-MM-DD`, if any. */
  updated?: string;
}

/** A post's credit line: its author, linked to their page where they have one, and its dates. */
export function Byline({ author, date, updated }: Props) {
  const name = author.url ? (
    <a href={author.url} rel="author" className="underline-offset-4 hover:underline">
      {author.name}
    </a>
  ) : (
    author.name
  );
  return (
    <p className="text-txt-sec mb-2 text-sm">
      By {name}
      {date && (
        <>
          {" · "}
          <time dateTime={date}>{date}</time>
        </>
      )}
      {updated && (
        <>
          {" · Updated "}
          <time dateTime={updated}>{updated}</time>
        </>
      )}
    </p>
  );
}
