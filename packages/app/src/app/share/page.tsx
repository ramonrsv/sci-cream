import type { Metadata } from "next";

import { ShareViewer } from "@/app/_components/recipe-share-viewer";
import { pageMetadata } from "@/lib/metadata";

/**
 * Static Open Graph card for shared recipes. The payload lives in the URL fragment, which is
 * never sent to the server, so per-recipe previews are not possible with stateless links.
 *
 * Kept out of search indexes, as crawlers see only the empty viewer.
 */
export const metadata: Metadata = {
  ...pageMetadata({
    title: "Shared Recipe",
    description: "A recipe shared from the Sci-Cream ice cream calculator",
    path: "/share",
  }),
  robots: { index: false },
};

/** Share-link viewer page: renders the recipe encoded in the URL fragment, read-only */
export default function SharePage() {
  return <ShareViewer />;
}
