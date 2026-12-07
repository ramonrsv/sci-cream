import type { Metadata } from "next";
import Link from "next/link";

import { NAV_ITEMS } from "@/lib/nav";

/** Link styling, as `Markdown` gives its links. */
const LINK_CLASS = "text-blue-500 hover:underline dark:text-blue-400";

/** The 404's title; Next keeps every 404 out of search indexes itself. */
export const metadata: Metadata = { title: "Page Not Found" };

/**
 * The site's 404 page, for any path no route serves. A built-in entry's page answers only to its
 * slug, so a renamed entry's old links land here, pointed to the searches to find it again.
 */
export default function NotFound() {
  return (
    <div className="page-gutters mx-auto mt-8 flex max-w-2xl flex-col gap-3">
      <h2 className="text-primary text-lg font-semibold">Page not found</h2>
      <p className="text-secondary">
        There&apos;s no page at this address. A recipe or ingredient may have been renamed: look for
        it among the{" "}
        <Link href={NAV_ITEMS.recipes.href} className={LINK_CLASS}>
          recipes
        </Link>{" "}
        or the{" "}
        <Link href={NAV_ITEMS.ingredients.href} className={LINK_CLASS}>
          ingredients
        </Link>
        , or start from the{" "}
        <Link href={NAV_ITEMS.home.href} className={LINK_CLASS}>
          home page
        </Link>
        .
      </p>
    </div>
  );
}
