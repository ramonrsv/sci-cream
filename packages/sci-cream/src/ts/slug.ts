/**
 * The URL slug of a built-in entry's name, or of a recipe's author: lowercase ASCII letters and
 * digits, with each run of other characters a `-`, as in `cocoa-powder-10-12-fat`.
 *
 * Accents and apostrophes are dropped, so `Crème` gives `creme` and `Baker's` gives `bakers`.
 */
export function entrySlug(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}|['’]/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
