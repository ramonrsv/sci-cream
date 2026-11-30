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
  /** Opens in a new tab: the target is outside the app, so opening it in place unloads the app */
  newTab?: boolean;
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
  api:         { href: "/rustdoc/sci_cream/index.html", label: "API",         icon: Braces, newTab: true },
  blog:        { href: "/blog",                         label: "Blog",        icon: Newspaper },
} as const satisfies Record<string, NavItem>;

/** {@link NAV_ITEMS} in sidebar order. */
export const NAV_ITEM_LIST: NavItem[] = Object.values(NAV_ITEMS);

/** Whether `href`'s item is the current page's: Home on `/` alone, which starts every path. */
export function isNavActive(pathname: string, href: string): boolean {
  return href === NAV_ITEMS.home.href ? pathname === href : pathname.startsWith(href);
}
