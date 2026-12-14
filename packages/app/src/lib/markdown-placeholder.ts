// Kept apart from `markdown-editor.ts`, which the field imports up front: importing ProseMirror
// here, rather than only types, would pull it into every page's shared chunk.
import type { Node as ProseNode } from "@milkdown/kit/prose/model";
import { Plugin, PluginKey } from "@milkdown/kit/prose/state";

/** Whether a document is a lone empty paragraph, the editor's empty state. */
export function isEmptyDoc(doc: ProseNode): boolean {
  const only = doc.childCount === 1 ? doc.firstChild : null;
  return only !== null && only.type.name === "paragraph" && only.content.size === 0;
}

/**
 * Shows `text` in an empty editor. The kit has no placeholder plugin, so this sets
 * `data-placeholder` and the `is-empty` class on the editable element while the document is empty,
 * and `globals.css` draws the text through `::before`. It's no `placeholder` attribute, so
 * `getByPlaceholderText` won't find it.
 */
export function placeholderPlugin(text: string): Plugin {
  return new Plugin({
    key: new PluginKey("markdown-placeholder"),
    props: {
      attributes: (state): Record<string, string> =>
        isEmptyDoc(state.doc) ? { class: "is-empty", "data-placeholder": text } : {},
    },
  });
}
