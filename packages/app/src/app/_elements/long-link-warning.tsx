import { LONG_LINK_WARN_CHARS } from "@/lib/url-payload";

/**
 * The share dialogs' warning that some chat apps may cut `link` short, shown once its encoded
 * payload passes {@link LONG_LINK_WARN_CHARS}, with `advice` on making it shorter. The payload, not
 * the whole link, is what the budget caps; the warning reports the link's own length.
 */
export function LongLinkWarning({
  link,
  advice,
  testId,
}: {
  link: { url: string; encoded: string };
  advice?: string;
  testId: string;
}) {
  if (link.encoded.length <= LONG_LINK_WARN_CHARS) return null;
  const warning =
    `This link is long (${String(link.url.length)} characters) and some chat apps may ` +
    "truncate it.";

  return (
    <p className="msg-warning p-2 text-xs" data-testid={testId}>
      {advice === undefined ? warning : `${warning} ${advice}`}
    </p>
  );
}
