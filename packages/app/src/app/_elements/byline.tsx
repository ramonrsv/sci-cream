import type { ArticleCredit } from "@/lib/authors";

/** An article's credit line: its author, linked to their page if they have one, and its dates. */
export function Byline({ author, date, updated }: ArticleCredit) {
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
