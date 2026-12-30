import type { Metadata } from "next";

import { IngredientShareViewer } from "@/app/_components/ingredient-share-viewer";
import {
  builtInIngredientAt,
  builtInIngredientMetadata,
  builtInIngredientParams,
} from "@/lib/entry-pages";
import type { BuiltInIngredientParams } from "@/lib/entry-paths";

interface Props {
  params: Promise<BuiltInIngredientParams>;
}

/** Every built-in ingredient's page is prerendered, so any other path is the site's 404. */
export const dynamicParams = false;

/** Returns every built-in ingredient's params for static generation. */
export function generateStaticParams() {
  return builtInIngredientParams();
}

/** Generates page metadata from the ingredient's name. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return builtInIngredientMetadata(builtInIngredientAt(await params));
}

/** A built-in ingredient's page: the ingredient share viewer, given the ingredient. */
export default async function BuiltInIngredientPage({ params }: Props) {
  return <IngredientShareViewer builtIn={builtInIngredientAt(await params)} />;
}
