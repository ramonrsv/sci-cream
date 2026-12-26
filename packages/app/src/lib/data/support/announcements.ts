import { db } from "@/lib/database/client";
import { announcementsTable, type AnnouncementInsert } from "@/lib/database/schema";
import { getMarkdownSummaries, type MarkdownPage } from "@/lib/markdown";
import { AnnouncementAudience } from "@/lib/notifications/announcement-audience";
import {
  MAX_ANNOUNCEMENT_BODY_CHARS,
  MAX_ANNOUNCEMENT_TITLE_CHARS,
} from "@/lib/notifications/notifications";

/**
 * Announces blog posts, lazily, the first time a server instance is asked for notifications.
 *
 * Not a `"use server"` module: it writes on no one's behalf, and exported as an endpoint it would
 * let any browser make the server touch the database. Posts are announced by whoever reads their
 * notifications first after a deploy that adds one, so publishing a post needs no extra step.
 *
 * Each post is keyed by its slug, so however many instances race to announce the same post, one
 * row lands. Like `isKnownSubject` in `../comments`, it reads `content/` at runtime.
 */

/** The one sync this server instance runs; content is fixed for an instance's lifetime. */
let synced: Promise<void> | undefined;

/** The `source_key` a blog post's announcement is stored under. */
export function blogSourceKey(slug: string): string {
  return `blog:${slug}`;
}

/** At most `max` characters of `text`, counted as Postgres's `char_length` counts them. */
function clip(text: string, max: number): string {
  const chars = [...text];
  return chars.length <= max ? text : `${chars.slice(0, max - 1).join("")}…`;
}

/**
 * Announce each of `posts` that has not been announced yet. Drafts are the caller's to leave out,
 * as `getMarkdownSummaries` does.
 *
 * Returns the slugs of the posts it announced or found already announced.
 */
export async function announceBlogPosts(posts: MarkdownPage[]): Promise<string[]> {
  if (posts.length === 0) return [];

  const rows: AnnouncementInsert[] = posts.map(({ slug, frontmatter }) => ({
    audience: AnnouncementAudience.Everyone,
    title: clip(`New post: ${frontmatter.title}`, MAX_ANNOUNCEMENT_TITLE_CHARS),
    body: frontmatter.description
      ? clip(frontmatter.description, MAX_ANNOUNCEMENT_BODY_CHARS)
      : null,
    href: `/blog/${slug}`,
    sourceKey: blogSourceKey(slug),
  }));
  await db.insert(announcementsTable).values(rows).onConflictDoNothing();

  return posts.map(({ slug }) => slug);
}

/**
 * Announce any published post not announced yet, once per server instance.
 *
 * The content tree ships with the build, so what it holds cannot change while an instance runs,
 * and after the first call this costs nothing. A failure is not remembered, so the next call tries
 * again. In development, a post added while the server runs is announced after a restart.
 */
export function syncBlogAnnouncements(): Promise<void> {
  synced ??= announceBlogPosts(getMarkdownSummaries("blog")).then(
    () => undefined,
    (error: unknown) => {
      synced = undefined;
      throw error;
    },
  );
  return synced;
}
