import type { Metadata } from "next";
import Link from "next/link";

import { NAV_ITEMS } from "@/lib/nav";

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
        <Link href={NAV_ITEMS.recipes.href} className="inline-link">
          recipes
        </Link>{" "}
        or the{" "}
        <Link href={NAV_ITEMS.ingredients.href} className="inline-link">
          ingredients
        </Link>
        , or start from the{" "}
        <Link href={NAV_ITEMS.home.href} className="inline-link">
          home page
        </Link>
        .
      </p>
    </div>
  );
}
