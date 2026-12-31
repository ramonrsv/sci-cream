import {
  isSpecEntryAlias,
  referenceAnchorUrl,
  specEntryName,
  type SpecEntryJson,
} from "@workspace/sci-cream";

import { verifyDefined } from "@/lib/util";

/** The crate's rustdoc, which the app hosts for the build it deploys. */
const DOCS_BASE = "/rustdoc/sci_cream";

/** A chapter of the Reference, or a section of one, shown beneath an entry's spec */
export interface SpecDocChapter {
  /** Its name in plain words, which can differ from its heading */
  title: string;
  /** What it covers, in a short line */
  about: string;
  /** Its route in the Reference */
  href: string;
}

/** The documentation shown beneath an entry's spec */
export interface SpecDocs {
  /** The entry's spec type, and its page of the hosted rustdoc */
  type: { kind: string; href: string };
  /** The Reference chapters on what the entry involves */
  chapters: SpecDocChapter[];
}

/**
 * Rustdoc page for each spec type, relative to {@link DOCS_BASE}. The paths cannot be templated:
 * `MicroSpec` is an enum, and `cocoa` and `dairy` keep each type in a submodule.
 */
const SPEC_TYPE_PAGES: Readonly<Record<string, string>> = {
  AlcoholSpec: "specs/alcohol/struct.AlcoholSpec.html",
  AliasSpec: "specs/alias/struct.AliasSpec.html",
  ChocolateLabelSpec: "specs/cocoa/label/struct.ChocolateLabelSpec.html",
  ChocolateSpec: "specs/cocoa/chocolate/struct.ChocolateSpec.html",
  CocoaPowderSpec: "specs/cocoa/cocoa_powder/struct.CocoaPowderSpec.html",
  CompositeSpec: "specs/composite/struct.CompositeSpec.html",
  DairyLabelSpec: "specs/dairy/label/struct.DairyLabelSpec.html",
  DairySheetSpec: "specs/dairy/sheet/struct.DairySheetSpec.html",
  DairySimpleSpec: "specs/dairy/simple/struct.DairySimpleSpec.html",
  EggSpec: "specs/egg/struct.EggSpec.html",
  EmulsifierSpec: "specs/emulsifier/struct.EmulsifierSpec.html",
  FruitSpec: "specs/fruit/struct.FruitSpec.html",
  FullSpec: "specs/full/struct.FullSpec.html",
  MicroSpec: "specs/micro/enum.MicroSpec.html",
  NutSpec: "specs/nut/struct.NutSpec.html",
  StabilizerSpec: "specs/stabilizer/struct.StabilizerSpec.html",
  SweetenerSpec: "specs/sweetener/struct.SweetenerSpec.html",
};

/** The value that the entry's spec body holds at the given dotted path, `undefined` if none */
function valueAt(entry: SpecEntryJson, path: string): unknown {
  const kind = specKindOf(entry);
  let node: unknown = kind === undefined ? undefined : (entry as Record<string, unknown>)[kind];
  for (const segment of path.split(".")) {
    if (typeof node !== "object" || node === null) return undefined;
    node = (node as Record<string, unknown>)[segment];
  }
  return node;
}

const LIST_FORMAT = new Intl.ListFormat("en", { type: "conjunction" });

/**
 * The names that the entry's spec body gives a value at `path`, listed as in a sentence, or
 * `undefined` if none has a section of the Reference, as `other` has none.
 */
function listSections(entry: SpecEntryJson, path: string): string | undefined {
  const names = Object.keys(valueAt(entry, path) ?? {}).filter((name) => referenceAnchorUrl(name));
  return names.length === 0 ? undefined : LIST_FORMAT.format(names);
}

/** A chapter's title, and what it covers, which can name what the entry holds */
interface ChapterText {
  title: string;
  about: string | ((entry: SpecEntryJson) => string);
}

/**
 * Chapters and sections of the Reference (`sci_cream::docs`), keyed by their headings' anchors.
 * Add one here first, then point a {@link SPEC_DOC_RULES} rule at it.
 */
const REFERENCE_CHAPTERS = {
  sweeteners: { title: "Sweeteners", about: "What they do, and how sweetness is measured" },
  sugars: {
    title: "Sugars",
    about: (entry) => {
      const names = listSections(entry, "sweeteners.sugars");
      return names
        ? `How the common ones differ, including ${names}`
        : "How the common ones differ";
    },
  },
  polyols: {
    title: "Polyols",
    about: (entry) => {
      const names = listSections(entry, "sweeteners.polyols");
      return names
        ? `Sugar alcohols, including ${names}`
        : "Sugar alcohols, most with fewer calories than sugar";
    },
  },
  "artificial-sweeteners": {
    title: "Artificial sweeteners",
    about: (entry) => {
      const names = listSections(entry, "sweeteners.artificial");
      return names
        ? `Sweeteners that add no bulk, including ${names}`
        : "Sweeteners that add no bulk";
    },
  },
  fibers: { title: "Fibers", about: "Inulin and oligofructose, which can replace fat and sugar" },
  "glucose-syrups-and-powders": {
    title: "Glucose syrups",
    about: "How they're made from starch, and what the DE number means",
  },
  dairy: { title: "Dairy", about: "What milk fat and the other milk solids each do" },
  "freezing-point-depression": {
    title: "Freezing point depression",
    about: "How sugars, alcohol, and salts keep some of the water from freezing",
  },
  "pac-afp-fpdf-se": {
    title: "Anti-freezing power (PAC)",
    about: "Power to lower the freezing point, compared with table sugar",
  },
  "absolute-pac": {
    title: "Absolute PAC",
    about: "Anti-freezing power relative to the water in a mix",
  },
  stabilizers: { title: "Stabilizers", about: "Thickening a mix, and keeping ice crystals small" },
  emulsifiers: {
    title: "Emulsifiers",
    about: "Smaller air cells, a smoother texture, and slower melting",
  },
  cocoa: { title: "Cocoa", about: "What cocoa butter and the other cocoa solids each do" },
} as const satisfies Record<string, ChapterText>;

/** Anchor of a chapter, or section, in {@link REFERENCE_CHAPTERS} */
type ReferenceAnchor = keyof typeof REFERENCE_CHAPTERS;

/** The Reference's route to `anchor`, from the anchors its chapters define */
function referenceHref(anchor: ReferenceAnchor): string {
  const href = referenceAnchorUrl(anchor);
  verifyDefined(href, `No chapter of the Reference defines #${anchor}`);
  return href;
}

/** Adds Reference chapters to an entry's links when {@link SpecDocRule.when} matches it */
interface SpecDocRule {
  /** `kind` is the entry's spec type name, as keyed in {@link SPEC_TYPE_PAGES} */
  when: (entry: SpecEntryJson, kind: string | undefined) => boolean;
  /** Chapters to link, in order; repeats across matching rules are dropped */
  chapters: readonly ReferenceAnchor[];
}

/** Matches entries of any of the given spec types */
function ofKind(...kinds: string[]): SpecDocRule["when"] {
  return (_entry, kind) => kind !== undefined && kinds.includes(kind);
}

/** Matches entries whose spec body holds a non-empty value at the given dotted path */
function hasPath(path: string): SpecDocRule["when"] {
  return (entry) => {
    const value = valueAt(entry, path);
    if (value === undefined || value === null) return false;
    return typeof value !== "object" || Object.keys(value).length > 0;
  };
}

/** Matches entries whose name matches the pattern */
function nameMatches(pattern: RegExp): SpecDocRule["when"] {
  return (entry) => pattern.test(specEntryName(entry));
}

/**
 * Which Reference chapters each entry gets, beyond its spec type's own page. Rules are independent
 * and additive — every match contributes — so a new heuristic is one more entry in this list.
 */
const SPEC_DOC_RULES: readonly SpecDocRule[] = [
  { when: ofKind("ChocolateSpec", "CocoaPowderSpec", "ChocolateLabelSpec"), chapters: ["cocoa"] },
  { when: ofKind("SweetenerSpec"), chapters: ["sweeteners", "pac-afp-fpdf-se"] },
  { when: ofKind("DairySimpleSpec", "DairyLabelSpec", "DairySheetSpec"), chapters: ["dairy"] },
  { when: ofKind("StabilizerSpec"), chapters: ["stabilizers"] },
  { when: ofKind("EmulsifierSpec"), chapters: ["emulsifiers"] },
  { when: ofKind("AlcoholSpec"), chapters: ["freezing-point-depression", "absolute-pac"] },
  { when: hasPath("sweeteners.sugars"), chapters: ["sugars"] },
  { when: hasPath("sweeteners.polyols"), chapters: ["polyols"] },
  { when: hasPath("sweeteners.artificial"), chapters: ["artificial-sweeteners"] },
  {
    // The chapter is on fibers as ingredients, not those a fruit or nut holds
    when: (entry, kind) => kind === "SweetenerSpec" && hasPath("fiber")(entry, kind),
    chapters: ["fibers"],
  },
  {
    when: nameMatches(/glucose (syrup|powder)|maltodextrin|hfcs|high fructose corn syrup/i),
    chapters: ["glucose-syrups-and-powders"],
  },
];

/**
 * The entry's spec type name — `AliasSpec` for aliases, otherwise its sole key besides `name`,
 * `category`, and `comments`. `undefined` if the shape is unrecognized.
 */
export function specKindOf(entry: SpecEntryJson): string | undefined {
  if (isSpecEntryAlias(entry)) return "AliasSpec";
  return Object.keys(entry).find((key) => !["name", "category", "comments"].includes(key));
}

/**
 * Documentation for an entry: its spec type's rustdoc page, and the Reference chapters every
 * matching {@link SPEC_DOC_RULES} rule contributes. `undefined` for an unrecognized spec type.
 */
export function specDocs(entry: SpecEntryJson): SpecDocs | undefined {
  const kind = specKindOf(entry);
  const page = kind === undefined ? undefined : SPEC_TYPE_PAGES[kind];
  if (kind === undefined || page === undefined) return undefined;

  const anchors = SPEC_DOC_RULES.filter((rule) => rule.when(entry, kind)).flatMap(
    (rule) => rule.chapters,
  );

  return {
    type: { kind, href: `${DOCS_BASE}/${page}` },
    chapters: [...new Set(anchors)].map((anchor) => {
      const { title, about }: ChapterText = REFERENCE_CHAPTERS[anchor];
      return {
        title,
        about: typeof about === "string" ? about : about(entry),
        href: referenceHref(anchor),
      };
    }),
  };
}
