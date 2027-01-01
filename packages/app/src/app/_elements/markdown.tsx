"use client";

import {
  type MouseEvent,
  type ReactNode,
  type RefObject,
  createContext,
  useContext,
  useId,
  useRef,
  useState,
} from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Bold,
  Code,
  CodeXml,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  type LucideIcon,
  Quote,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { Popover, PopoverButton, PopupPanel } from "@/app/_elements/popup";
import type { MarkdownEditorHandle } from "@/app/_elements/markdown-editor";
import { rehypeCitations } from "@/lib/citations";
import { usePersistedState } from "@/lib/hooks/use-persisted-state";
import { isAppRoute, opensInNewTab } from "@/lib/links";
import {
  type ActiveFormats,
  type FormatAction,
  type MarkdownMode,
  NO_ACTIVE_FORMATS,
  isMarkdownMode,
} from "@/lib/markdown-editor";
import { leafKey } from "@/lib/storage-keys";

/**
 * Read-only markdown renderer for comments and notes. Supports GFM (tables, task lists, footnotes,
 * autolinks) via `remark-gfm`. Raw HTML is not rendered (react-markdown's safe default), so user
 * text can't inject markup; it shows as text, or with `skipHtml` not at all. A link to another site
 * opens in a new tab; an in-app route, the API docs at `/rustdoc/` included, opens in place, as a
 * `Link` (`lib/links.ts`), unless `appLinksInNewTab` sends those to a new tab too, as an embed's
 * frame must. Citations are set off from the prose as on the app's pages (`lib/citations.ts`).
 *
 * Outbound links carry `ugc nofollow` alongside `noopener noreferrer`: this renders public comment
 * threads as well as private notes, and untrusted text must not pass link equity to whatever it
 * points at. Applied to every caller rather than via props, so new public surface cannot forget it.
 */
export function Markdown({
  text,
  className = "",
  appLinksInNewTab = false,
  skipHtml = false,
}: {
  text: string;
  className?: string;
  appLinksInNewTab?: boolean;
  skipHtml?: boolean;
}) {
  // Footnote ids come from their labels, so each Markdown on a page needs a prefix of its own
  const footnotePrefix = `${useId()}-`;
  return (
    // `relative` contains the footnotes' `sr-only` heading, which is absolute:
    // past the bottom of a scrolling ancestor, it would otherwise stretch the page to reach it
    <div
      className={`prose prose-sm dark:prose-invert text-secondary relative max-w-none leading-relaxed ${className}`}
    >
      <ReactMarkdown
        skipHtml={skipHtml}
        remarkPlugins={[remarkGfm]}
        remarkRehypeOptions={{ clobberPrefix: footnotePrefix }}
        rehypePlugins={[rehypeCitations]}
        components={{
          // Footnotes link back by id, so other attributes pass on; `node` is react-markdown's own
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          a: ({ node, href, children, ...attributes }) => {
            if (href !== undefined && isAppRoute(href)) {
              return appLinksInNewTab ? (
                <a {...attributes} href={href} target="_blank" rel="noopener noreferrer">
                  {children}
                </a>
              ) : (
                <Link {...attributes} href={href}>
                  {children}
                </Link>
              );
            }
            const newTab = href !== undefined && opensInNewTab(href);
            return (
              <a
                {...attributes}
                href={href}
                {...(newTab ? { target: "_blank", rel: "noopener noreferrer ugc nofollow" } : {})}
              >
                {children}
              </a>
            );
          },
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}

/** The field's box classes, for the loading box `next/dynamic` renders without props. */
const BoxClassContext = createContext("");

/** Stands in for the editor while its chunk loads, at the field's size, so nothing shifts. */
function EditorLoadingBox() {
  return <div aria-hidden className={`px-2 py-1 ${useContext(BoxClassContext)}`} />;
}

const MarkdownEditor = dynamic(
  () => import("@/app/_elements/markdown-editor").then((module) => module.MarkdownEditor),
  { ssr: false, loading: EditorLoadingBox },
);

/** The shortcut prefix shown in titles; ProseMirror's `Mod` is Cmd on a Mac, Ctrl elsewhere. */
const MOD = "Ctrl/⌘";

/** The toolbar's formatting buttons other than Link, which sits between the marks and blocks. */
const FORMAT_BUTTONS: Record<FormatAction, { label: string; shortcut: string; icon: LucideIcon }> =
  {
    strong: { label: "Bold", shortcut: `${MOD}+B`, icon: Bold },
    emphasis: { label: "Italic", shortcut: `${MOD}+I`, icon: Italic },
    inlineCode: { label: "Inline code", shortcut: `${MOD}+E`, icon: Code },
    bulletList: { label: "Bullet list", shortcut: `${MOD}+Alt+8`, icon: List },
    orderedList: { label: "Numbered list", shortcut: `${MOD}+Alt+7`, icon: ListOrdered },
    blockquote: { label: "Quote", shortcut: `${MOD}+Shift+B`, icon: Quote },
  };

const TOOLBAR_ICON_SIZE = 14;
const TOOLBAR_BUTTON_CLASS = "rounded p-1";

/** One formatting button; a mouse press keeps the editor's focus, and so its selection. */
function FormatButton({
  action,
  editor,
  active,
}: {
  action: FormatAction;
  editor: MarkdownEditorHandle | undefined;
  active: boolean;
}) {
  const { label, shortcut, icon: Icon } = FORMAT_BUTTONS[action];
  return (
    <button
      type="button"
      aria-label={label}
      title={`${label} (${shortcut})`}
      aria-pressed={active}
      disabled={editor === undefined}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => {
        editor?.format(action);
        editor?.focus();
      }}
      className={TOOLBAR_BUTTON_CLASS}
    >
      <Icon size={TOOLBAR_ICON_SIZE} />
    </button>
  );
}

/**
 * The link popup's form: a URL, taken as typed, applied to the selection or the link it's in; on
 * a link, Remove unlinks it. Mounts on each open, so it reads the link at the selection afresh.
 */
function LinkForm({ editor, close }: { editor: MarkdownEditorHandle; close: () => void }) {
  const [initialHref] = useState(() => editor.currentLink());
  const [href, setHref] = useState(initialHref ?? "");

  // Headless UI refocuses the Link button on close, so the editor takes focus back after it
  const done = () => {
    close();
    setTimeout(() => editor.focus());
  };

  return (
    <form
      className="flex w-72 flex-col gap-2 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (href.trim() === "") return;
        editor.applyLink(href.trim());
        done();
      }}
    >
      <input
        type="text"
        inputMode="url"
        value={href}
        onChange={(e) => setHref(e.target.value)}
        placeholder="https://…"
        aria-label="Link URL"
        className="boxed-input px-1.5 py-0.5 text-sm"
      />
      <div className="flex justify-end gap-2">
        {initialHref !== undefined && (
          <button
            type="button"
            onClick={() => {
              editor.removeLink();
              done();
            }}
            className="action-button px-2 py-0.5 text-sm"
          >
            Remove
          </button>
        )}
        <button
          type="submit"
          disabled={href.trim() === ""}
          className="action-button px-2 py-0.5 text-sm"
        >
          Apply
        </button>
      </div>
    </form>
  );
}

/** The Link button and its popup; `buttonRef` lets Ctrl/Cmd+K in the editor open it. */
function LinkButton({
  editor,
  active,
  buttonRef,
}: {
  editor: MarkdownEditorHandle | undefined;
  active: boolean;
  buttonRef: RefObject<HTMLButtonElement | null>;
}) {
  return (
    <Popover className="flex">
      <PopoverButton
        ref={buttonRef}
        aria-label="Link"
        title={`Link (${MOD}+K)`}
        aria-pressed={active}
        disabled={editor === undefined}
        onMouseDown={(e: MouseEvent) => e.preventDefault()}
        className={TOOLBAR_BUTTON_CLASS}
      >
        <LinkIcon size={TOOLBAR_ICON_SIZE} />
      </PopoverButton>
      <PopupPanel anchor={{ to: "bottom start", gap: 4, padding: 8 }} focus>
        {({ close }) => <>{editor !== undefined && <LinkForm editor={editor} close={close} />}</>}
      </PopupPanel>
    </Popover>
  );
}

/**
 * The formatting row above a {@link MarkdownField}'s box: Bold, Italic, Inline code, Link, Bullet
 * list, Numbered list, and Quote, then the source toggle at the far end. The formatting buttons
 * act on the rich editor, so they're disabled in source mode and while the editor loads.
 */
function MarkdownToolbar({
  editor,
  active,
  linkButtonRef,
  children,
}: {
  editor: MarkdownEditorHandle | undefined;
  active: ActiveFormats;
  linkButtonRef: RefObject<HTMLButtonElement | null>;
  /** The controls at the row's far end. */
  children: ReactNode;
}) {
  const format = (action: FormatAction) => (
    <FormatButton key={action} action={action} editor={editor} active={active[action]} />
  );
  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      className="markdown-toolbar flex items-center gap-0.5 px-1 py-0.5"
    >
      {(["strong", "emphasis", "inlineCode"] as const).map(format)}
      <LinkButton editor={editor} active={active.link} buttonRef={linkButtonRef} />
      {(["bulletList", "orderedList", "blockquote"] as const).map(format)}
      <div className="ml-auto flex items-center">{children}</div>
    </div>
  );
}

/**
 * Controlled markdown field with a formatting toolbar, in two modes. Rich, the default, is a
 * Milkdown editor showing the note styled as `Markdown` renders it, and writing it back as
 * markdown; source is a textarea holding the markdown as is. The parent owns the value; the field
 * picks the mode. Switching to source shows the markdown the editor last emitted; switching back
 * loads the textarea's text into a fresh editor.
 *
 * Mounting never calls `onChange`, so an untouched note is never rewritten; an edit in rich mode
 * writes the note back as the editor serializes it (new formatting as `-` bullets, `_emphasis_`
 * and `**strong**`), and source mode never rewrites. A value the editor didn't write itself, such
 * as a newly loaded note, reloads the editor with it. `ariaLabel` and `testId` name the editable
 * element in either mode.
 *
 * Each render site passes its own `persistKey` so its mode is remembered independently of every
 * other field; with `persistKey` undefined the mode is plain state and nothing is stored.
 */
export function MarkdownField({
  value,
  onChange,
  ariaLabel = "Comments",
  placeholder = "Add comments…",
  className = "",
  boxClassName = "min-h-20",
  testId,
  persistKey,
}: {
  value: string;
  onChange: (value: string) => void;
  ariaLabel?: string;
  placeholder?: string;
  /** Extra classes merged onto the field, e.g. `markdown-field-fill`. */
  className?: string;
  /** Extra classes merged onto the editing box in either mode; callers use this to tune height. */
  boxClassName?: string;
  /** `data-testid` for the editing box in either mode. */
  testId?: string;
  /** Persistence root for this instance's mode; leaf key is `${persistKey}:mode`. */
  persistKey?: string;
}) {
  const [mode, setMode] = usePersistedState<MarkdownMode>(leafKey(persistKey, "mode"), "rich", {
    isValid: isMarkdownMode,
  });
  const [editor, setEditor] = useState<MarkdownEditorHandle>();
  const [active, setActive] = useState<ActiveFormats>(NO_ACTIVE_FORMATS);
  const linkButtonRef = useRef<HTMLButtonElement>(null);
  // The editor reads its value only when it mounts, so a new value it didn't write itself, such as
  // a loaded batch's notes, remounts it under a new key to show that value instead.
  const [shownValue, setShownValue] = useState(value);
  const [editorWrote, setEditorWrote] = useState<string>();
  const [editorKey, setEditorKey] = useState(0);
  if (value !== shownValue) {
    setShownValue(value);
    if (value !== editorWrote) setEditorKey((key) => key + 1);
  }

  const source = mode === "source";
  const shownEditor = source ? undefined : editor;

  return (
    <div className={`markdown-field flex flex-col ${className}`}>
      <MarkdownToolbar
        editor={shownEditor}
        active={shownEditor === undefined ? NO_ACTIVE_FORMATS : active}
        linkButtonRef={linkButtonRef}
      >
        <button
          type="button"
          aria-label="Markdown source"
          title={source ? "Back to formatted text" : "Edit the markdown source"}
          aria-pressed={source}
          onClick={() => setMode(source ? "rich" : "source")}
          className={TOOLBAR_BUTTON_CLASS}
        >
          <CodeXml size={TOOLBAR_ICON_SIZE} />
        </button>
      </MarkdownToolbar>
      {source ? (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-label={ariaLabel}
          data-testid={testId}
          className={`markdown-source text-primary px-2 py-1 text-sm leading-relaxed ${boxClassName}`}
        />
      ) : (
        <BoxClassContext value={boxClassName}>
          <MarkdownEditor
            key={editorKey}
            initialValue={value}
            onChange={(markdown) => {
              setEditorWrote(markdown);
              onChange(markdown);
            }}
            ariaLabel={ariaLabel}
            placeholder={placeholder}
            boxClassName={`px-2 py-1 ${boxClassName}`}
            testId={testId}
            onReady={setEditor}
            onActiveChange={setActive}
            onLinkShortcut={() => linkButtonRef.current?.click()}
          />
        </BoxClassContext>
      )}
    </div>
  );
}
