import type { ReactNode } from "react";
import Link from "next/link";

/**
 * A link to a built-in entry's page, calm among the text around it (`.entry-link`). It opens in
 * place, client-side, or in a new tab with `newTab`, for a page that must stay put, like an embed.
 * `onClick` runs as it is followed, before the page is left.
 *
 * Not prefetched: a recipe links each of its rows, and most are never followed.
 */
export function EntryLink({
  href,
  newTab = false,
  onClick,
  children,
}: {
  href: string;
  newTab?: boolean;
  onClick?: () => void;
  children: ReactNode;
}) {
  if (newTab) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="entry-link"
        onClick={onClick}
      >
        {children}
      </a>
    );
  }
  return (
    <Link href={href} prefetch={false} className="entry-link" onClick={onClick}>
      {children}
    </Link>
  );
}
