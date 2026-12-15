"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { RailNav } from "@/app/_elements/rail-nav";
import { docsHref, type DocsNavNode } from "@/lib/docs";
import { useActiveHeading } from "@/lib/hooks/use-active-heading";
import type { MarkdownHeading } from "@/lib/markdown";

/** Heading levels listed under the current page; `h1` is its title, already the entry above. */
const TOC_HEADING_LEVELS = [2, 3];

/** One indent step; nested lists compose, so a single constant covers every depth. */
const NEST_CLASS = "pl-3";

/** The headings a page contributes to the contents, in document order. */
function listedHeadings(headings: MarkdownHeading[]): MarkdownHeading[] {
  return headings.filter(({ level }) => TOC_HEADING_LEVELS.includes(level));
}

/** Depth-first walk, so the page being read can be found by route wherever it sits. */
function flattenNav(nodes: DocsNavNode[]): DocsNavNode[] {
  return nodes.flatMap((node) => [node, ...flattenNav(node.children)]);
}

interface HeadingsProps {
  headings: MarkdownHeading[];
  /** Heading currently being read, marked `location` since `page` belongs to the page link. */
  activeId: string | undefined;
}

/** In-page anchors for the page being read. Plain `<a>`, a fragment needing no router work. */
function HeadingList({ headings, activeId }: HeadingsProps) {
  const listed = listedHeadings(headings);
  if (listed.length === 0) return null;

  return (
    <ul className={`${NEST_CLASS} flex flex-col`}>
      {listed.map(({ id, text, level }) => (
        <li key={id}>
          <a
            href={`#${id}`}
            aria-current={id === activeId ? "location" : undefined}
            className={`hover:bg-hov hover:text-txt-prim block rounded-md py-1 pr-2 text-xs ${level > 2 ? "pl-5" : "pl-2"} ${id === activeId ? "text-txt-prim" : "text-txt-sec"}`}
          >
            {text}
          </a>
        </li>
      ))}
    </ul>
  );
}

interface ItemProps {
  node: DocsNavNode;
  /** Route being read, from `usePathname`. */
  pathname: string;
  activeId: string | undefined;
}

/**
 * A page link, its headings when it is the page being read, then the pages nested under it when
 * the page being read is it or one beneath it: a branch not being read takes one line.
 */
function NavItem({ node, pathname, activeId }: ItemProps) {
  const href = docsHref(node.slug);
  // Exact, not `startsWith`: `/docs/other-resources` would otherwise match its own child pages.
  const current = pathname === href;
  // The trailing `/` keeps `/docs/other` from opening for `/docs/other-resources`
  const open = current || pathname.startsWith(`${href}/`);

  return (
    <li>
      <Link
        href={href}
        aria-current={current ? "page" : undefined}
        className={`sidebar-item ${current ? "sidebar-item-active" : ""} gap-2 px-2`}
      >
        {node.title}
      </Link>
      {current && <HeadingList headings={node.headings} activeId={activeId} />}
      {open && node.children.length > 0 && (
        <ul className={`${NEST_CLASS} flex flex-col`}>
          {node.children.map((child) => (
            <NavItem key={child.slug} node={child} pathname={pathname} activeId={activeId} />
          ))}
        </ul>
      )}
    </li>
  );
}

interface Props {
  /** The docs page tree, as built by `getDocsNav`. */
  nav: DocsNavNode[];
}

/**
 * Table of contents for the docs section: the top-level pages, the pages of the branch being read,
 * and the current page's headings.
 *
 * A rail beside the article at `md+`, a collapsible bar above it below that.
 */
export function DocsToc({ nav }: Props) {
  const pathname = usePathname();

  const current = flattenNav(nav).find((node) => docsHref(node.slug) === pathname);
  const headingIds = listedHeadings(current?.headings ?? []).map(({ id }) => id);
  const activeId = useActiveHeading(headingIds, pathname);

  return (
    <RailNav label="Documentation" toggleLabel="Contents">
      {nav.map((node) => (
        <NavItem key={node.slug} node={node} pathname={pathname} activeId={activeId} />
      ))}
    </RailNav>
  );
}
