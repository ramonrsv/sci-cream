import type { Metadata } from "next";
import Link from "next/link";

import { MarkdownArticle } from "@/app/_elements/markdown-article";
import { RailNav } from "@/app/_elements/rail-nav";
import { builtInAuthorAt, builtInAuthorMetadata, builtInAuthorParams } from "@/lib/entry-pages";
import { builtInRecipePath, type BuiltInAuthorParams } from "@/lib/entry-paths";
import { renderMarkdown } from "@/lib/markdown";
import { NAV_ITEMS } from "@/lib/nav";

interface Props {
  params: Promise<BuiltInAuthorParams>;
}

/** Every built-in recipe author's page is prerendered, so any other path is the site's 404. */
export const dynamicParams = false;

/** Returns every built-in recipe author's params for static generation. */
export function generateStaticParams() {
  return builtInAuthorParams();
}

/** Generates page metadata from the author's name and recipes. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return builtInAuthorMetadata(builtInAuthorAt(await params));
}

/**
 * A built-in recipe author's page: a link back to the search, then their data file's intro as its
 * body, an article as a docs page's is, beside a rail of their recipes in data file order.
 */
export default async function BuiltInAuthorPage({ params }: Props) {
  const { name, intro, recipes } = builtInAuthorAt(await params);
  const { contentHtml } = await renderMarkdown(`# Recipes by ${name}\n\n${intro.text}`);
  return (
    <div className="doc-shell" data-testid="author-page">
      <RailNav label="Recipes" toggleLabel="Recipes" className="md:w-60">
        {recipes.map((recipe) => (
          <li key={recipe.name}>
            <Link href={builtInRecipePath(recipe)} className="sidebar-item px-2">
              {recipe.name}
            </Link>
          </li>
        ))}
      </RailNav>
      <div className="doc-content">
        <Link href={NAV_ITEMS.recipes.href} className="quiet-link mb-4 block w-fit">
          All recipes
        </Link>
        <MarkdownArticle html={contentHtml} />
      </div>
    </div>
  );
}
