"use client";

import { useId } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { usePersistedState } from "@/lib/hooks/use-persisted-state";
import { isAppRoute, opensInNewTab } from "@/lib/links";
import { leafKey } from "@/lib/storage-keys";

/** Link styling, the same whether a link is a Next `Link` or a plain anchor. */
const LINK_CLASS = "text-blue-500 hover:underline dark:text-blue-400";

/**
 * Read-only markdown renderer for comments and notes. Supports GFM (tables, task lists, footnotes,
 * autolinks) via `remark-gfm`. Raw HTML is not rendered (react-markdown's safe default), so user
 * text can't inject markup. A link to another site opens in a new tab; an in-app route, the API
 * docs at `/rustdoc/` included, opens in place, as a `Link` (`lib/links.ts`), unless
 * `appLinksInNewTab` sends those to a new tab too, as an embed's frame must.
 *
 * Outbound links carry `ugc nofollow` alongside `noopener noreferrer`: this renders public comment
 * threads as well as private notes, and untrusted text must not pass link equity to whatever it
 * points at. Applied to every caller rather than via props, so new public surface cannot forget it.
 */
export function Markdown({
  text,
  className = "",
  appLinksInNewTab = false,
}: {
  text: string;
  className?: string;
  appLinksInNewTab?: boolean;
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
        remarkPlugins={[remarkGfm]}
        remarkRehypeOptions={{ clobberPrefix: footnotePrefix }}
        components={{
          // Footnotes link back by id, so other attributes pass on; `node` is react-markdown's own
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          a: ({ node, href, children, ...attributes }) => {
            if (href !== undefined && isAppRoute(href)) {
              return appLinksInNewTab ? (
                <a
                  {...attributes}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={LINK_CLASS}
                >
                  {children}
                </a>
              ) : (
                <Link {...attributes} href={href} className={LINK_CLASS}>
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
                className={LINK_CLASS}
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

/** Which face of a {@link MarkdownField} is shown */
type MarkdownTab = "write" | "preview";

const isMarkdownTab = (value: MarkdownTab) => value === "write" || value === "preview";

/**
 * Controlled markdown editor: a textarea with a Write/Preview tab pair. The parent owns the value;
 * this widget only toggles which face is shown. The textarea keeps the "Comments" accessible label
 * so existing callers and tests address it the same way.
 *
 * Each render site passes its own `persistKey` so its tab choice is remembered independently of
 * every other field; with `persistKey` undefined the tab is plain state and nothing is stored.
 */
export function MarkdownField({
  value,
  onChange,
  ariaLabel = "Comments",
  placeholder = "Add comments…",
  textareaClassName = "min-h-20",
  textareaTestId,
  persistKey,
}: {
  value: string;
  onChange: (value: string) => void;
  ariaLabel?: string;
  placeholder?: string;
  /** Extra classes merged onto the textarea/preview box; callers use this to tune height. */
  textareaClassName?: string;
  /** `data-testid` for the textarea, so existing callers keep their test hooks. */
  textareaTestId?: string;
  /** Persistence root for this instance's tab; leaf key is `${persistKey}:tab`. */
  persistKey?: string;
}) {
  const [tab, setTab] = usePersistedState<MarkdownTab>(leafKey(persistKey, "tab"), "write", {
    isValid: isMarkdownTab,
  });

  const tabClass = (t: MarkdownTab) =>
    `rounded px-2 py-0.5 ${tab === t ? "bg-surface text-primary font-medium" : "text-secondary hover:text-primary"}`;

  return (
    <div className="flex flex-col">
      <div className="flex gap-1 text-xs" role="tablist" aria-label="Comment editor mode">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "write"}
          onClick={() => setTab("write")}
          className={tabClass("write")}
        >
          Write
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "preview"}
          onClick={() => setTab("preview")}
          className={tabClass("preview")}
        >
          Preview
        </button>
      </div>
      {tab === "write" ? (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-label={ariaLabel}
          data-testid={textareaTestId}
          className={`markdown-field text-primary text-sm leading-relaxed ${textareaClassName}`}
        />
      ) : (
        <div className={`markdown-field overflow-auto ${textareaClassName}`}>
          {value.trim() ? (
            <Markdown text={value} />
          ) : (
            <p className="text-secondary text-sm italic">Nothing to preview.</p>
          )}
        </div>
      )}
    </div>
  );
}
