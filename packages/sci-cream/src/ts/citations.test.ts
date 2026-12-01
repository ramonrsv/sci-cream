import { describe, expect, test } from "vitest";

import { type Bibliography, citeBibliography } from "./citations";

const BIBLIOGRAPHY: Bibliography = new Map([
  ["1", "One."],
  ["3", "Three."],
  ["12", "Twelve."],
]);

const cite = (markdown: string) => citeBibliography("doc", markdown, BIBLIOGRAPHY);

describe("citeBibliography", () => {
  test("appends each cited number's definition once, in numeric order", () => {
    expect(cite("A[^12] b[^3] c[^12].\n")).toBe(
      "A[^12] b[^3] c[^12].\n\n[^3]: Three.\n[^12]: Twelve.",
    );
  });

  // Only a line's opening `[^N]:` is a definition
  test("cites a number followed by a colon", () => {
    expect(cite("As cited[^3]:\n\n> Quoted.")).toBe("As cited[^3]:\n\n> Quoted.\n\n[^3]: Three.");
  });

  test("leaves a document citing nothing as written", () => {
    expect(cite("Plain.\n")).toBe("Plain.\n");
  });

  test("leaves a named footnote to the document that defines it", () => {
    const markdown = "A[^note] b[^1].\n\n[^note]: Local.";
    expect(cite(markdown)).toBe(`${markdown}\n\n[^1]: One.`);
  });

  // So a page can show the syntax itself
  test("takes citations in code as text", () => {
    const markdown = "Write `[^x]` or `[^9]`:\n\n```md\nA[^7].\n\n[^7]: Own.\n```\n";
    expect(cite(markdown)).toBe(markdown);
  });

  test("throws for a number the bibliography lacks", () => {
    expect(() => cite("A[^9].")).toThrow("'doc' misuses the bibliography: cites [^9], not in it");
  });

  test("throws for a named footnote the document doesn't define", () => {
    expect(() => cite("A[^note].")).toThrow("cites [^note], never defined");
  });

  test("throws for a numbered definition in the document, numbers being the bibliography's", () => {
    expect(() => cite("A[^1].\n\n[^1]: Mine.")).toThrow("defines [^1] itself");
  });
});
