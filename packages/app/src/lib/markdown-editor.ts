import type { CommonmarkFormat } from "@milkdown/kit/preset/commonmark";

/** The two faces of a {@link MarkdownField}: the rich editor, and the markdown it stores. */
export type MarkdownMode = "rich" | "source";

/** Guards a stored mode, so a stale or foreign value falls back to the default. */
export const isMarkdownMode = (value: MarkdownMode) => value === "rich" || value === "source";

/**
 * A formatting button of the {@link MarkdownField}'s toolbar, other than Link, which takes a URL:
 * the three marks, then the three blocks.
 */
export type FormatAction =
  | "strong"
  | "emphasis"
  | "inlineCode"
  | "bulletList"
  | "orderedList"
  | "blockquote";

/** Whether each format, and a link, is on at the selection, for the toolbar's `aria-pressed`. */
export type ActiveFormats = Record<FormatAction | "link", boolean>;

/** Nothing on, as while the editor loads, or in source mode. */
export const NO_ACTIVE_FORMATS: ActiveFormats = {
  strong: false,
  emphasis: false,
  inlineCode: false,
  link: false,
  bulletList: false,
  orderedList: false,
  blockquote: false,
};

/** The toolbar's states from Milkdown's format at the selection; a list by the innermost one. */
export function activeFormats(format: CommonmarkFormat): ActiveFormats {
  return {
    strong: format.strong,
    emphasis: format.emphasis,
    inlineCode: format.inlineCode,
    link: format.link !== null,
    bulletList: format.list === "bullet",
    orderedList: format.list === "ordered",
    blockquote: format.blockquote,
  };
}

/** Whether two {@link ActiveFormats} agree, so an update that changes none skips a render. */
export function sameActiveFormats(a: ActiveFormats, b: ActiveFormats): boolean {
  return (Object.keys(a) as (keyof ActiveFormats)[]).every((key) => a[key] === b[key]);
}

/**
 * The note the serializer's markdown stands for: `remark-stringify` ends a document with a
 * newline, which a stored note doesn't, and an empty document is the empty string, as an empty
 * textarea is.
 */
export function trimSerializedMarkdown(markdown: string): string {
  return markdown.replace(/\s+$/, "");
}
