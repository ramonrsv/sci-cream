import type { Metadata } from "next";

import { ShareViewer } from "@/app/_components/recipe-share-viewer";
import {
  builtInRecipeAt,
  builtInRecipeMetadata,
  builtInRecipeParams,
  type BuiltInRecipeParams,
} from "@/lib/entry-pages";

interface Props {
  params: Promise<BuiltInRecipeParams>;
}

/** Every built-in recipe's page is prerendered, so any other path is the site's 404. */
export const dynamicParams = false;

/** Returns every built-in recipe's params for static generation. */
export async function generateStaticParams() {
  return builtInRecipeParams();
}

/** Generates page metadata from the recipe's name and author. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return builtInRecipeMetadata(builtInRecipeAt(await params));
}

/** A built-in recipe's page: the share viewer's detail, given the recipe. */
export default async function BuiltInRecipePage({ params }: Props) {
  return <ShareViewer builtIn={builtInRecipeAt(await params)} />;
}
