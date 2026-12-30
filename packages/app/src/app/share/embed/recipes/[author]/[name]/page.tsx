import type { Metadata } from "next";

import { ShareViewer } from "@/app/_components/recipe-share-viewer";
import {
  builtInRecipeAt,
  builtInRecipeEmbedMetadata,
  builtInRecipeParams,
} from "@/lib/entry-pages";
import type { BuiltInRecipeParams } from "@/lib/entry-paths";

interface Props {
  params: Promise<BuiltInRecipeParams>;
}

/** Every built-in recipe's embed is prerendered, so any other path is the site's 404. */
export const dynamicParams = false;

/** Returns every built-in recipe's params for static generation. */
export function generateStaticParams() {
  return builtInRecipeParams();
}

/** Generates the embed's metadata from the recipe's name and author. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return builtInRecipeEmbedMetadata(builtInRecipeAt(await params));
}

/**
 * A built-in recipe's embed, for third-party iframes: its page's path under `/share/embed`, the
 * share viewer's compact variant, with "View full recipe" linking to the page.
 */
export default async function BuiltInRecipeEmbedPage({ params }: Props) {
  return <ShareViewer embed builtIn={builtInRecipeAt(await params)} />;
}
