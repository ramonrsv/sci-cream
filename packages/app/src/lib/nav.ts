import {
  BookOpen,
  Braces,
  Calculator,
  House,
  Library,
  ListChecks,
  Newspaper,
  Wheat,
  type LucideIcon,
} from "lucide-react";

/** A sidebar link */
export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** The path the item is active under, where `href` is one page of it, not its root */
  section?: string;
}

/** Primary navigation links shown in the sidebar, which the home page's directory also names. */
// prettier-ignore
export const NAV_ITEMS = {
  home:        { href: "/",                             label: "Home",        icon: House },
  calculator:  { href: "/calculator",                   label: "Calculator",  icon: Calculator },
  recipes:     { href: "/recipes",                      label: "Recipes",     icon: BookOpen },
  make:        { href: "/make-recipe",                  label: "Make",        icon: ListChecks },
  ingredients: { href: "/ingredients",                  label: "Ingredients", icon: Wheat },
  docs:        { href: "/docs",                         label: "Docs",        icon: Library },
  api:         { href: "/rustdoc/sci_cream/index.html", label: "API",         icon: Braces, section: "/rustdoc/" },
  blog:        { href: "/blog",                         label: "Blog",        icon: Newspaper },
} as const satisfies Record<string, NavItem>;

/** {@link NAV_ITEMS} in sidebar order. */
export const NAV_ITEM_LIST: NavItem[] = Object.values(NAV_ITEMS);

/** The admin console, which titles the header but has no sidebar link: only admins can open it. */
export const ADMIN_NAV_ITEM = { href: "/admin", label: "Admin" };

/** Route of the comment-moderation queue. */
export const MODERATION_ROUTE = "/admin/reports";

/** Route of the list of every page's comments. */
export const ADMIN_COMMENTS_ROUTE = "/admin/comments";

/** The admin console's pages, in the order its rail lists them. */
export const ADMIN_PAGES = [
  { href: ADMIN_NAV_ITEM.href, label: "Overview" },
  { href: MODERATION_ROUTE, label: "Reports" },
  { href: ADMIN_COMMENTS_ROUTE, label: "Comments" },
];

/** Whether `item` is the current page's: Home on `/` alone, which starts every path. */
export function isNavActive(
  pathname: string,
  { href, section = href }: Pick<NavItem, "href" | "section">,
): boolean {
  return href === NAV_ITEMS.home.href ? pathname === href : pathname.startsWith(section);
}
