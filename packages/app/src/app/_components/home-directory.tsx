import Link from "next/link";

import { docsHref, type DocsNavNode } from "@/lib/docs";
import { NAV_ITEMS, type NavItem } from "@/lib/nav";
import type { EmbeddedDataSummary } from "@/lib/sci-cream/embedded-data";
import { NAVBAR_ICON_SIZE } from "@/lib/styles/sizes";
import { verifyDefined } from "@/lib/util";

/** "A, B, and C", for the recipe authors. */
const LIST_FORMAT = new Intl.ListFormat("en", { type: "conjunction" });

/** One of the app's tools: its sidebar item, so the icon teaches the sidebar, and a blurb. */
function ToolEntry({ item, children }: { item: NavItem; children: React.ReactNode }) {
  const Icon = item.icon;
  return (
    <li>
      <Link href={item.href} className="home-entry flex gap-3 px-3 py-2.5">
        <Icon size={NAVBAR_ICON_SIZE} className="text-txt-sec mt-0.5 shrink-0" aria-hidden />
        <span className="flex flex-col gap-0.5">
          <span className="font-medium">{item.label}</span>
          <span className="text-txt-sec text-sm">{children}</span>
        </span>
      </Link>
    </li>
  );
}

/** The docs page at `slug`, wherever it sits in the tree; a page missing from it is an error. */
function findDocsPage(nav: DocsNavNode[], slug: string): DocsNavNode {
  const walk = (nodes: DocsNavNode[]): DocsNavNode | undefined =>
    nodes.map((node) => (node.slug === slug ? node : walk(node.children))).find(Boolean);
  const page = walk(nav);
  verifyDefined(page, `No docs page "${slug}" in the docs nav`);
  return page;
}

interface LearnEntryProps {
  page: DocsNavNode;
  /** The blurb, written for this page rather than taken from the frontmatter. */
  children: React.ReactNode;
  /** Shown under the entry, outside its link, so it can hold links of its own. */
  after?: React.ReactNode;
}

/** One docs page, titled as the docs contents title it. */
function LearnEntry({ page, children, after }: LearnEntryProps) {
  return (
    <li>
      <Link href={docsHref(page.slug)} className="home-entry flex flex-col gap-0.5 px-3 py-2.5">
        <span className="font-medium">{page.title}</span>
        <span className="text-txt-sec text-sm">{children}</span>
      </Link>
      {after}
    </li>
  );
}

/** Links to the chapters under a docs page, in contents order. */
function ChapterLinks({ chapters }: { chapters: DocsNavNode[] }) {
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1 px-3 pt-0.5 pb-2.5 text-sm">
      {chapters.map((chapter) => (
        <li key={chapter.slug}>
          <Link href={docsHref(chapter.slug)} className="home-inline-link">
            {chapter.title}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** A heading over one column of entries. */
function ColumnHeading({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="mb-2 px-3 text-xl font-semibold tracking-tight">
      {children}
    </h2>
  );
}

interface Props {
  /** The built-in data, counted for the blurbs. */
  data: EmbeddedDataSummary;
  /** The docs contents, which title the Learn entries and list the Reference's chapters. */
  docsNav: DocsNavNode[];
}

/**
 * Where to go: the app's tools in one column, as the sidebar names them, and the docs to learn
 * from in the other, as the docs contents names them.
 */
export function HomeDirectory({ data, docsNav }: Props) {
  const reference = findDocsPage(docsNav, "reference");
  return (
    <div className="grid gap-10 md:grid-cols-2 md:gap-8">
      <section aria-labelledby="home-tools" className="-mx-3">
        <ColumnHeading id="home-tools">Make ice cream</ColumnHeading>
        <ul className="flex flex-col gap-1">
          <ToolEntry item={NAV_ITEMS.calculator}>
            Build a recipe and auto-balance it, watching its composition, sweetness, and freezing
            curves beside up to two references.
          </ToolEntry>
          <ToolEntry item={NAV_ITEMS.recipes}>
            Start from {data.recipeCount} built-in recipes by{" "}
            {LIST_FORMAT.format(data.recipeAuthors)}, or save and share your own.
          </ToolEntry>
          <ToolEntry item={NAV_ITEMS.make}>
            Turn one or more recipes into a weighing checklist, share it with whoever is measuring,
            and save each batch you make.
          </ToolEntry>
          <ToolEntry item={NAV_ITEMS.ingredients}>
            Look up the composition of {data.nonAliasIngredientCount} ingredients, each defined by
            hand from labels, data sheets, and the literature.
          </ToolEntry>
        </ul>
      </section>

      <section aria-labelledby="home-learn" className="-mx-3">
        <ColumnHeading id="home-learn">Learn the science</ColumnHeading>
        <ul className="flex flex-col gap-1">
          <LearnEntry page={findDocsPage(docsNav, "getting-started")}>
            Load a built-in recipe into the calculator and start changing it.
          </LearnEntry>
          <LearnEntry page={findDocsPage(docsNav, "science")}>
            A gentler introduction for home cooks, less formal than the Reference.
          </LearnEntry>
          <LearnEntry page={reference} after={<ChapterLinks chapters={reference.children} />}>
            In-depth chapters, citing the literature:
          </LearnEntry>
          <LearnEntry page={findDocsPage(docsNav, "other-resources")}>
            Books, sites, and other calculators worth knowing.
          </LearnEntry>
        </ul>
      </section>
    </div>
  );
}
