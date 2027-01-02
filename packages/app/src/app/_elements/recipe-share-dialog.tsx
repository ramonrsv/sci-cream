"use client";

import { useEffect, useMemo, useState } from "react";
import { Share2 } from "lucide-react";

import type { LightRecipe } from "@workspace/sci-cream";

import { CopyableField } from "@/app/_elements/copyable-field";
import { LongLinkWarning } from "@/app/_elements/long-link-warning";
import { Popover, PopoverButton, PopupPanel } from "@/app/_elements/popup";
import {
  builtInRecipeEmbedUrl,
  builtInRecipeUrl,
  type BuiltInRecipeRef,
} from "@/lib/built-in-link";
import { useSessionResources } from "@/lib/resources/session";
import { DETAIL_PANEL_ACTION_ICON_SIZE } from "@/lib/styles/sizes";
import {
  ShareErrorKind,
  encodeSharePayload,
  findShareLinkProblem,
  findUserDefinedShareNames,
  makeEmbedSnippet,
  makeSharePayload,
  makeShareUrl,
} from "@/lib/recipe/share";

/**
 * What the dialog says in place of a self-contained link that wouldn't open, besides the advice
 * from {@link shorterLinkAdvice} when it's too big: too big, or too long a name or version for the
 * link's caps, which the app doesn't impose when it saves them.
 */
const LINK_PROBLEM_MESSAGES = {
  tooLarge: "This recipe is too big for a link.",
  other:
    "This recipe can't go in a link: its name, an ingredient's name or its version is too long.",
};

/**
 * How to make a self-contained link shorter, naming only what the link holds: its comments, its
 * custom ingredients, or both; `undefined` when it holds neither, and only its rows make it long.
 */
function shorterLinkAdvice(hasComments: boolean, hasSpecs: boolean): string | undefined {
  const parts = [hasComments && "comments", hasSpecs && "custom ingredients"].filter(Boolean);
  if (parts.length === 0) return undefined;
  return `Leaving out its ${parts.join(" or ")} makes the link shorter.`;
}

/** A recipe to share, as its self-contained links encode it. */
interface ShareableRecipe {
  name: string;
  rows: LightRecipe;
  evaporation?: number;
  comments?: string;
  versionName?: string;
}

/** Switch between a built-in recipe's links by name and its self-contained ones. */
function LinkSourceSwitch({
  byName,
  onChange,
}: {
  byName: boolean;
  onChange: (byName: boolean) => void;
}) {
  const options = [
    { value: true, label: "By name" },
    { value: false, label: "Self-contained" },
  ];

  return (
    <div className="flex" role="group" aria-label="Link source">
      {options.map(({ value, label }) => (
        <button
          key={label}
          type="button"
          onClick={() => onChange(value)}
          aria-pressed={byName === value}
          className={`action-button px-2 py-0.5 text-sm ${
            byName === value ? "border-brd font-medium" : ""
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** A built-in recipe's share and embed links by name, which show it as the app has it then. */
function NameLinkFields({ recipe }: { recipe: BuiltInRecipeRef }) {
  const { origin } = window.location;

  return (
    <>
      <p className="text-secondary text-xs leading-relaxed">
        Anyone with the link can view this built-in recipe. It links by name, so it shows the recipe
        as the app has it when opened.
      </p>
      <CopyableField
        label="Link"
        value={builtInRecipeUrl(recipe, origin)}
        copyLabel="Copy link"
        testId="share-link"
      />
      <CopyableField
        label="Embed"
        value={makeEmbedSnippet(builtInRecipeEmbedUrl(recipe, origin))}
        copyLabel="Copy embed"
        testId="share-embed"
      />
    </>
  );
}

/**
 * The self-contained share/embed links for the given recipe, re-encoded as the user opts individual
 * user-defined ingredient specs in or out. Mounted fresh on every dialog open (Headless UI unmounts
 * the panel when closed), so consent always starts from "none shared".
 */
function PayloadLinkFields({ name, rows, evaporation, comments, versionName }: ShareableRecipe) {
  const { userIngredientSpecs } = useSessionResources();

  const userDefinedNames = useMemo(
    () =>
      findUserDefinedShareNames(
        rows,
        userIngredientSpecs.map((spec) => spec.name),
      ),
    [rows, userIngredientSpecs],
  );

  // Opt-in per design: sharing a spec publishes its full composition to anyone with the link.
  const [includedNames, setIncludedNames] = useState<ReadonlySet<string>>(new Set());
  // Comments default to included — they're less sensitive than compositions, but still opt-out.
  const [includeComments, setIncludeComments] = useState(true);
  // Version labels are opt-in: only the recipe name and rows are shared until this is checked.
  const [includeVersion, setIncludeVersion] = useState(false);
  // A link that wouldn't open carries its problem in place of the URLs, for the dialog to explain.
  // The encoded payload is kept beside them: it, not the link, is what the long-link budget caps.
  const [urls, setUrls] = useState<
    | { share: string; embed: string; encoded: string; advice?: string }
    | { problem: ShareErrorKind; advice?: string }
    | undefined
  >(undefined);

  /** Toggle whether the named ingredient's spec is inlined into the link. */
  const toggleIncluded = (ingredientName: string) => {
    setIncludedNames((prev) => {
      const next = new Set(prev);
      if (next.has(ingredientName)) next.delete(ingredientName);
      else next.add(ingredientName);
      return next;
    });
  };

  // Re-encode whenever the inputs or the spec consent change; encoding is async (native streams).
  useEffect(() => {
    let cancelled = false;

    const build = async () => {
      const specs = userIngredientSpecs
        .filter((spec) => includedNames.has(spec.name))
        .map((spec) => spec.spec);
      const payload = makeSharePayload(
        name,
        rows,
        evaporation,
        includeComments ? comments : undefined,
        specs,
        includeVersion ? versionName : undefined,
      );
      const encoded = await encodeSharePayload(payload);
      if (cancelled) return;
      const problem = findShareLinkProblem(payload, encoded);
      const advice = shorterLinkAdvice(payload.c !== undefined, payload.s !== undefined);
      if (problem !== undefined) {
        setUrls({ problem, advice });
        return;
      }
      setUrls({
        share: makeShareUrl(encoded, window.location.origin),
        embed: makeShareUrl(encoded, window.location.origin, true),
        encoded,
        advice,
      });
    };

    void build();
    return () => {
      cancelled = true;
    };
  }, [
    name,
    rows,
    evaporation,
    comments,
    includeComments,
    versionName,
    includeVersion,
    includedNames,
    userIngredientSpecs,
  ]);

  return (
    <>
      <p className="text-secondary text-xs leading-relaxed">
        Anyone with the link can view this recipe. The recipe itself is encoded in the link — no
        account needed, and nothing is stored on the server.
      </p>

      {userDefinedNames.length > 0 && (
        <div className="flex flex-col gap-1" data-testid="share-spec-consent">
          <span className="text-secondary text-xs font-medium tracking-wide uppercase">
            Your custom ingredients
          </span>
          <p className="text-secondary text-xs leading-relaxed">
            Checked ingredients embed their <em>full specification</em> in the link, visible to
            anyone who has it. Unchecked ones share by name only and will show as unresolved.
          </p>
          <ul>
            {userDefinedNames.map((ingredientName) => (
              <li key={ingredientName}>
                <label className="flex items-center gap-1 text-sm">
                  <input
                    type="checkbox"
                    checked={includedNames.has(ingredientName)}
                    onChange={() => toggleIncluded(ingredientName)}
                  />
                  <span className="truncate" title={ingredientName}>
                    {ingredientName}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}

      {comments && (
        <label className="flex items-center gap-1 text-sm">
          <input
            type="checkbox"
            checked={includeComments}
            onChange={() => setIncludeComments((prev) => !prev)}
            data-testid="share-include-comments"
          />
          Include comments
        </label>
      )}

      {versionName !== undefined && (
        <label className="flex items-center gap-1 text-sm">
          <input
            type="checkbox"
            checked={includeVersion}
            onChange={() => setIncludeVersion((prev) => !prev)}
            data-testid="share-include-version"
          />
          Include version ({versionName})
        </label>
      )}

      {urls && "problem" in urls && (
        <p className="msg-warning p-2 text-xs" data-testid="share-link-problem">
          {urls.problem !== ShareErrorKind.TooLarge
            ? LINK_PROBLEM_MESSAGES.other
            : urls.advice === undefined
              ? LINK_PROBLEM_MESSAGES.tooLarge
              : `${LINK_PROBLEM_MESSAGES.tooLarge} ${urls.advice}`}
        </p>
      )}

      {urls && "share" in urls && (
        <>
          <CopyableField
            label="Link"
            value={urls.share}
            copyLabel="Copy link"
            testId="share-link"
          />
          {/* Under the link it's about: an embed goes into a page's HTML, not a chat */}
          <LongLinkWarning
            link={{ url: urls.share, encoded: urls.encoded }}
            advice={urls.advice}
            testId="share-length-warning"
          />
          <CopyableField
            label="Embed"
            value={makeEmbedSnippet(urls.embed)}
            copyLabel="Copy embed"
            testId="share-embed"
          />
        </>
      )}
    </>
  );
}

/**
 * Share dialog body: the self-contained links, or for a built-in recipe a switch between them and
 * its links by name, on which it opens.
 */
function ShareDialogBody({ builtIn, ...recipe }: { builtIn?: BuiltInRecipeRef } & ShareableRecipe) {
  const [byName, setByName] = useState(builtIn !== undefined);

  return (
    <div className="flex w-80 flex-col gap-3 p-3">
      <span className="font-semibold">Share recipe</span>
      {builtIn && <LinkSourceSwitch byName={byName} onChange={setByName} />}
      {builtIn && byName ? <NameLinkFields recipe={builtIn} /> : <PayloadLinkFields {...recipe} />}
    </div>
  );
}

/**
 * Share action: an icon button opening a popup with a copyable share link and `<iframe>` embed
 * snippet, plus an opt-in consent list when user-saved ingredient specs are used. `rows` come from
 * {@link makeLightRecipeAllRows} (editor) or a saved version; disabled when there are none. With
 * `builtIn`, the popup also offers the recipe's links by name, and opens on them.
 */
export function ShareRecipeAction({
  name,
  builtIn,
  rows,
  evaporation,
  comments,
  versionName,
  buttonClassName = "action-button px-2 py-0.5 text-sm",
  iconSize = DETAIL_PANEL_ACTION_ICON_SIZE,
}: ShareableRecipe & { builtIn?: BuiltInRecipeRef; buttonClassName?: string; iconSize?: number }) {
  const disabled = rows.length === 0;
  const title = disabled ? "Add ingredients to share" : "Share recipe";

  // `flex` on the Popover wrapper lets the button fill it, matching sibling buttons' height.
  return (
    <Popover className="flex">
      <PopoverButton
        className={buttonClassName}
        title={title}
        aria-label="Share recipe"
        disabled={disabled}
        data-testid="share-recipe-button"
      >
        <Share2 size={iconSize} />
      </PopoverButton>
      <PopupPanel data-testid="share-dialog">
        <ShareDialogBody
          name={name}
          builtIn={builtIn}
          rows={rows}
          evaporation={evaporation}
          comments={comments}
          versionName={versionName}
        />
      </PopupPanel>
    </Popover>
  );
}
