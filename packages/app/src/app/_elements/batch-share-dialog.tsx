"use client";

import { useEffect, useState } from "react";
import { Share2 } from "lucide-react";

import { CopyableField } from "@/app/_elements/copyable-field";
import { Popover, PopoverButton, PopupPanel } from "@/app/_elements/popup";
import { type Batch, displayVersion } from "@/lib/batch/batch";
import {
  BATCH_URL_WARN_CHARS,
  BatchErrorKind,
  encodeBatchPayload,
  findBatchLinkProblem,
  makeBatchPayload,
  makeBatchUrl,
} from "@/lib/batch/share";
import { DETAIL_PANEL_ACTION_ICON_SIZE } from "@/lib/styles/sizes";

/**
 * What the dialog says in place of a link that wouldn't open: too big, or a title, name, version
 * or amount past the link's caps, which the app doesn't impose when it saves a batch.
 */
const LINK_PROBLEM_MESSAGES = {
  tooLarge:
    "This checklist is too big for a link. Sharing fewer recipes at once, or shorter notes, " +
    "makes the link shorter.",
  other:
    "This checklist can't go in a link: its title, a name or a version label is too long, or " +
    "an amount too large.",
};

/** Dialog body: builds the handoff link for the current batch and offers it for copying. */
function BatchShareDialogBody({ batch }: { batch: Batch }) {
  // The encoded payload is kept beside the link: it, not the link, is what the size budget caps.
  // A link that wouldn't open carries its problem in place of the URL, for the dialog to explain
  const [link, setLink] = useState<
    { url: string; encoded: string } | { problem: BatchErrorKind } | undefined
  >(undefined);
  // Version labels are opt-in: only the recipe name and rows are shared until this is checked.
  const [includeVersions, setIncludeVersions] = useState(false);
  const hasVersions = batch.recipes.some((recipe) => displayVersion(recipe.version) !== undefined);

  // Encoding is async (native CompressionStream), so build the link in an effect
  useEffect(() => {
    let cancelled = false;
    const build = async () => {
      const payload = makeBatchPayload(batch, { includeVersions });
      const encoded = await encodeBatchPayload(payload);
      if (cancelled) return;
      const problem = findBatchLinkProblem(payload, encoded);
      setLink(
        problem === undefined
          ? { url: makeBatchUrl(encoded, window.location.origin), encoded }
          : { problem },
      );
    };
    void build();
    return () => {
      cancelled = true;
    };
  }, [batch, includeVersions]);

  return (
    <div className="flex w-80 flex-col gap-3 p-3">
      <span className="font-semibold">Share checklist</span>
      <p className="text-secondary text-xs leading-relaxed">
        Anyone with this link sees the same checklist and can check items off on their own device.
        Progress is tracked per device, not shared back.
      </p>

      {hasVersions && (
        <label className="flex items-center gap-1 text-sm">
          <input
            type="checkbox"
            checked={includeVersions}
            onChange={() => setIncludeVersions((prev) => !prev)}
            data-testid="batch-share-include-versions"
          />
          Include version labels
        </label>
      )}

      {/* The blurb stays put while the link builds, so the panel does not resize in place */}
      {link === undefined ? (
        <p className="text-secondary text-sm">Building link…</p>
      ) : "problem" in link ? (
        <p className="msg-warning p-2 text-xs" data-testid="batch-share-link-problem">
          {link.problem === BatchErrorKind.TooLarge
            ? LINK_PROBLEM_MESSAGES.tooLarge
            : LINK_PROBLEM_MESSAGES.other}
        </p>
      ) : (
        <>
          <CopyableField
            label="Checklist link"
            value={link.url}
            copyLabel="Copy"
            testId="batch-share-link"
          />
          {link.encoded.length > BATCH_URL_WARN_CHARS && (
            <p className="msg-warning p-2 text-xs" data-testid="batch-share-length-warning">
              This link is long ({link.url.length} characters) and some chat apps may truncate it.
              Consider sharing fewer recipes at once.
            </p>
          )}
        </>
      )}
    </div>
  );
}

/**
 * Toolbar action opening the handoff-link dialog for a batch. Disabled until the batch has
 * something to weigh, since an empty checklist is not shareable.
 */
export function ShareBatchAction({
  batch,
  buttonClassName = "action-button px-2 py-0.5 text-sm",
  iconSize = DETAIL_PANEL_ACTION_ICON_SIZE,
}: {
  batch: Batch;
  buttonClassName?: string;
  iconSize?: number;
}) {
  const disabled = batch.recipes.every((recipe) => recipe.rows.length === 0);

  return (
    <Popover className="flex">
      <PopoverButton
        className={buttonClassName}
        disabled={disabled}
        title={disabled ? "Add a recipe to share the checklist" : "Share checklist"}
        data-testid="share-batch-button"
      >
        <Share2 size={iconSize} />
      </PopoverButton>
      {/* Width and padding live on the body, matching the recipe share dialog */}
      <PopupPanel data-testid="batch-share-dialog">
        <BatchShareDialogBody batch={batch} />
      </PopupPanel>
    </Popover>
  );
}
