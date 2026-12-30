// Apart from `./bibliography`, which bundles the generated definitions, so `gen-data`, which
// writes them, can cite from them too.

/** The crate's bibliography: each footnote's definition, by its number, such as `34`. */
export type Bibliography = ReadonlyMap<string, string>;

/** Fenced code blocks and code spans, whose text cites nothing. */
const CODE = /^ {0,3}(`{3,}|~{3,})[\s\S]*?^ {0,3}\1|(`+)[\s\S]*?\2/gm;

/** A footnote citation, `[^label]`, once definitions' markers are out of the way. */
export const CITATION = /\[\^([^\]\s]+)\]/g;

/** A footnote definition, `[^label]:`, opening a line. */
const DEFINITION = /^ {0,3}\[\^([^\]\s]+)\]:/gm;

/** A label the bibliography owns. */
const NUMBERED = /^\d+$/;

/**
 * Add to `markdown` the bibliography entries it cites, so it renders on its own.
 *
 * A numbered footnote, `[^34]`, cites entry 34 of the bibliography: its definition, `[^34]: …`, is
 * appended to the end of `markdown`, once per number, in numeric order. A named footnote, such as
 * `[^my-note]`, is ordinary markdown, which `markdown` defines itself. A citation inside code is
 * left as text.
 *
 * Throws, naming `label`, if `markdown` cites a number the bibliography lacks, cites a named
 * footnote it doesn't define, or defines a numbered footnote itself, numbers being reserved for
 * the bibliography.
 */
export function citeBibliography(
  label: string,
  markdown: string,
  bibliography: Bibliography,
): string {
  const text = markdown.replace(CODE, "");
  /** Footnote labels `pattern` matches in `within`, folded to lower case, as GFM matches them. */
  const labels = (pattern: RegExp, within: string) =>
    new Set([...within.matchAll(pattern)].map(([, found]) => found.toLowerCase()));
  const defined = labels(DEFINITION, text);
  const cited = [...labels(CITATION, text.replace(DEFINITION, ""))];
  const numbered = cited.filter((n) => NUMBERED.test(n)).sort((a, b) => Number(a) - Number(b));

  const errors = [
    ...[...defined].filter((n) => NUMBERED.test(n)).map((n) => `defines [^${n}] itself`),
    ...numbered.filter((n) => !bibliography.has(n)).map((n) => `cites [^${n}], not in it`),
    ...cited
      .filter((name) => !NUMBERED.test(name) && !defined.has(name))
      .map((name) => `cites [^${name}], never defined`),
  ];
  if (errors.length > 0) {
    throw new Error(`'${label}' misuses the bibliography: ${errors.join("; ")}`);
  }
  if (numbered.length === 0) return markdown;
  const block = numbered.map((n) => `[^${n}]: ${bibliography.get(n)}`).join("\n");
  return `${markdown.trimEnd()}\n\n${block}`;
}
