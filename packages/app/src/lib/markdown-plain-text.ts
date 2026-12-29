import { remark } from "remark";
import remarkGfm from "remark-gfm";

/** The parts of a markdown syntax tree node that its plain text is read from. */
interface MarkdownNode {
  type: string;
  value?: string;
  alt?: string | null;
  children?: MarkdownNode[];
}

/** Nodes whose text is kept apart from the text around them, as their own line would be. */
const BLOCK_TYPES = new Set([
  "paragraph",
  "heading",
  "blockquote",
  "listItem",
  "code",
  "table",
  "tableRow",
  "tableCell",
  "footnoteDefinition",
  "thematicBreak",
]);

/** Push the text of `node` onto `parts`, a space around each block, and no raw HTML. */
function collectText(node: MarkdownNode, parts: string[]) {
  const block = BLOCK_TYPES.has(node.type);
  if (block) parts.push(" ");

  if (node.type === "text" || node.type === "inlineCode" || node.type === "code") {
    parts.push(node.value ?? "");
  } else if (node.type === "image") {
    parts.push(node.alt ?? "");
  } else if (node.type === "break") {
    parts.push(" ");
  }
  node.children?.forEach((child) => collectText(child, parts));

  if (block) parts.push(" ");
}

/**
 * Markdown as the plain text a reader sees: no emphasis marks, link targets or list bullets, and
 * blocks run together on one line. Longer than `maxChars`, it is cut at a word, ending in "…".
 *
 * For a short preview, where rendered markdown would not fit, such as a notification's quote.
 */
export function markdownPlainText(markdown: string, maxChars: number = Infinity): string {
  const parts: string[] = [];
  collectText(remark().use(remarkGfm).parse(markdown), parts);
  const text = parts.join("").replace(/\s+/g, " ").trim();
  if (text.length <= maxChars) return text;

  const cut = text.slice(0, maxChars - 1);
  const atWord = cut.lastIndexOf(" ");
  // A single word longer than the limit is cut inside it, rather than leaving nothing.
  return `${(atWord > 0 ? cut.slice(0, atWord) : cut).trimEnd()}…`;
}
