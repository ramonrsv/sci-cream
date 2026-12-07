import type { Metadata } from "next";
import Link from "next/link";

import { Markdown } from "@/app/_elements/markdown";
import {
  builtInAuthorAt,
  builtInAuthorMetadata,
  builtInAuthorParams,
  builtInRecipePath,
  type BuiltInAuthorParams,
} from "@/lib/entry-pages";
import { NAV_ITEMS } from "@/lib/nav";

interface Props {
  params: Promise<BuiltInAuthorParams>;
}

/** Every built-in recipe author's page is prerendered, so any other path is the site's 404. */
export const dynamicParams = false;

/** Returns every built-in recipe author's params for static generation. */
export async function generateStaticParams() {
  return builtInAuthorParams();
}

/** Generates page metadata from the author's name and recipes. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return builtInAuthorMetadata(builtInAuthorAt(await params));
}

/**
 * A built-in recipe author's page: their recipes, each linking to its page, listed as the search
 * lists them, then their data file's intro in full.
 */
export default async function BuiltInAuthorPage({ params }: Props) {
  const { name, intro, recipes } = builtInAuthorAt(await params);
  return (
    <div
      className="page-gutters mx-auto mt-4 flex max-w-3xl flex-col gap-4"
      data-testid="author-page"
    >
      <Link href={NAV_ITEMS.recipes.href} className="quiet-link w-fit">
        All recipes
      </Link>
      <h2 className="text-primary text-base font-semibold">Recipes by {name}</h2>
      <ul className="flex flex-col gap-1.5">
        {recipes.map((recipe) => (
          <li key={recipe.name}>
            <Link href={builtInRecipePath(recipe)} className="search-list-item block">
              <span className="text-primary block truncate text-sm font-medium">{recipe.name}</span>
            </Link>
          </li>
        ))}
      </ul>
      {intro && (
        <section aria-labelledby="author-intro" className="flex flex-col gap-2">
          <h3 id="author-intro" className="text-primary text-sm font-semibold">
            About {intro.title}
          </h3>
          <Markdown text={intro.text} />
        </section>
      )}
    </div>
  );
}
