"use client";

import { useEffect, useRef } from "react";
import {
  Editor,
  defaultValueCtx,
  editorViewCtx,
  editorViewOptionsCtx,
  remarkStringifyOptionsCtx,
  rootCtx,
} from "@milkdown/kit/core";
import { clipboard } from "@milkdown/kit/plugin/clipboard";
import { history } from "@milkdown/kit/plugin/history";
import { listener, listenerConfigCtx, listenerCtx } from "@milkdown/kit/plugin/listener";
import {
  commonmark,
  findLink,
  getCommonmarkFormat,
  linkSchema,
  removeLinkCommand,
  setLinkCommand,
  toggleBlockquoteCommand,
  toggleBulletListCommand,
  toggleEmphasisCommand,
  toggleInlineCodeCommand,
  toggleOrderedListCommand,
  toggleStrongCommand,
} from "@milkdown/kit/preset/commonmark";
import { gfm } from "@milkdown/kit/preset/gfm";
import { keymap } from "@milkdown/kit/prose/keymap";
import { $prose, callCommand } from "@milkdown/kit/utils";
import { Milkdown, MilkdownProvider, useEditor } from "@milkdown/react";

import {
  type ActiveFormats,
  type FormatAction,
  activeFormats,
  sameActiveFormats,
  trimSerializedMarkdown,
} from "@/lib/markdown-editor";
import { placeholderPlugin } from "@/lib/markdown-placeholder";

/** What the {@link MarkdownField}'s toolbar does to the editor, handed up once it's mounted. */
export interface MarkdownEditorHandle {
  /** Toggles a mark on the selection, or a block around it. */
  format: (action: FormatAction) => void;
  /** The href of the link at the selection, if any, for the link popup to edit. */
  currentLink: () => string | undefined;
  /** Links the selection, or the link it's in, to `href`; at a cursor, inserts `href` linked. */
  applyLink: (href: string) => void;
  /** Unlinks the link at the selection, keeping its text. */
  removeLink: () => void;
  /** Returns focus to the editor, as a toolbar button or the link popup leaves it. */
  focus: () => void;
}

/** The {@link MarkdownEditor}'s props; see {@link MarkdownField} for those it passes through. */
export interface MarkdownEditorProps {
  /** Seeds the document once per mount; later changes aren't pushed in. */
  initialValue: string;
  /** Called with the note's markdown after each change to the document, never on mount. */
  onChange: (value: string) => void;
  ariaLabel: string;
  placeholder: string;
  /** Classes for the editable element, the call site's height among them. */
  boxClassName: string;
  testId?: string;
  /** Receives the handle once the editor is ready, and `undefined` when it goes. */
  onReady: (handle: MarkdownEditorHandle | undefined) => void;
  /** Called with the formats on at the selection, once mounted and on each change of them. */
  onActiveChange: (active: ActiveFormats) => void;
  /** Called on Ctrl/Cmd+K, for the toolbar to open its link popup. */
  onLinkShortcut: () => void;
}

/** The callbacks the editor's listeners call: the latest props', as the editor outlives renders. */
type Callbacks = Pick<MarkdownEditorProps, "onChange" | "onActiveChange" | "onLinkShortcut">;

/** The editable box's own classes: the look of rendered markdown, while editable. */
const EDITOR_CLASS =
  "markdown-editor prose prose-sm dark:prose-invert text-primary max-w-none leading-relaxed";

const FORMAT_COMMANDS = {
  strong: toggleStrongCommand,
  emphasis: toggleEmphasisCommand,
  inlineCode: toggleInlineCodeCommand,
  bulletList: toggleBulletListCommand,
  orderedList: toggleOrderedListCommand,
  blockquote: toggleBlockquoteCommand,
} as const satisfies Record<FormatAction, unknown>;

/** The Milkdown editor, inside the provider its hooks need. */
function MilkdownEditor(props: MarkdownEditorProps) {
  const { initialValue, ariaLabel, placeholder, boxClassName, testId, onReady } = props;
  const callbacks = useRef<Callbacks>(props);
  useEffect(() => {
    callbacks.current = props;
  });

  const { get, loading } = useEditor(
    (root) =>
      Editor.make()
        .config((ctx) => {
          ctx.set(rootCtx, root);
          ctx.set(defaultValueCtx, initialValue);
          // A note is short, so its markdown is reported on each change, not after a pause, or a
          // Save pressed right after typing would take the note from before
          ctx.set(listenerConfigCtx, { debounce: 0 });
          ctx.update(remarkStringifyOptionsCtx, (options) => ({
            ...options,
            bullet: "-" as const,
            emphasis: "_" as const,
            strong: "*" as const,
          }));
          ctx.update(editorViewOptionsCtx, (options) => ({
            ...options,
            attributes: {
              "aria-multiline": "true",
              "aria-label": ariaLabel,
              ...(testId !== undefined && { "data-testid": testId }),
              class: `${EDITOR_CLASS} ${boxClassName}`,
            },
            // A link in the editor is text being edited, so a click places the caret in it
            handleDOMEvents: {
              click: (_view, event) => {
                if (event.target instanceof Element && event.target.closest("a")) {
                  event.preventDefault();
                }
                return false;
              },
            },
          }));

          let active: ActiveFormats | undefined;
          const report = (next: ActiveFormats) => {
            if (active !== undefined && sameActiveFormats(active, next)) return;
            active = next;
            callbacks.current.onActiveChange(next);
          };
          ctx
            .get(listenerCtx)
            .mounted((ctx) => report(activeFormats(getCommonmarkFormat(ctx))))
            .stateUpdated((ctx, state) => report(activeFormats(getCommonmarkFormat(ctx, state))))
            .markdownUpdated((_ctx, markdown) =>
              callbacks.current.onChange(trimSerializedMarkdown(markdown)),
            );
        })
        .use(commonmark)
        .use(gfm)
        .use(history)
        .use(clipboard)
        .use(listener)
        .use($prose(() => placeholderPlugin(placeholder)))
        .use(
          $prose(() =>
            keymap({
              "Mod-k": () => {
                callbacks.current.onLinkShortcut();
                return true;
              },
            }),
          ),
        ),
    // Seeded once per mount: callers remount by `key` to reseed
    [],
  );

  useEffect(() => {
    const editor = loading ? undefined : get();
    if (editor === undefined) return;

    const view = () => editor.ctx.get(editorViewCtx);
    // The link popup refocuses after it closes, by when the editor may have gone
    let live = true;
    onReady({
      format: (action) => editor.action(callCommand(FORMAT_COMMANDS[action].key)),
      currentLink: () => findLink(view().state, linkSchema.type(editor.ctx))?.href,
      applyLink: (href) => editor.action(callCommand(setLinkCommand.key, { href })),
      removeLink: () => editor.action(callCommand(removeLinkCommand.key)),
      focus: () => {
        if (live) view().focus();
      },
    });
    return () => {
      live = false;
      onReady(undefined);
    };
    // `get` is new each render, while the editor it reads is made once; `onReady` is a state setter
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  return <Milkdown />;
}

/**
 * The rich face of a {@link MarkdownField}: a Milkdown (ProseMirror) editor with the commonmark
 * and GFM presets, so it reads a note as `Markdown` renders it, footnotes, tables, and task lists
 * included. Its content takes `Markdown`'s prose classes, so a note looks as it will once saved.
 *
 * A list, emphasis, or strong text keeps the marker the note wrote it with; one the editor makes
 * is written with `-`, `_`, and `**`. The markdown is trimmed of the serializer's final newline.
 * Loaded through `next/dynamic` by `MarkdownField`, so Milkdown reaches only pages showing one.
 */
export function MarkdownEditor(props: MarkdownEditorProps) {
  return (
    <MilkdownProvider>
      <MilkdownEditor {...props} />
    </MilkdownProvider>
  );
}
