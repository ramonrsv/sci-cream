import { describe, it, expect } from "vitest";

import { markdownPlainText } from "@/lib/markdown-plain-text";

describe("markdownPlainText", () => {
  it("leaves out emphasis, code marks and link targets", () => {
    expect(
      markdownPlainText("A **worked** _example_ for `sorbet`, see [the docs](https://x.y/z)."),
    ).toBe("A worked example for sorbet, see the docs.");
  });

  it("runs headings, lists, quotes and code blocks together on one line", () => {
    const markdown = "# Title\n\n- one\n- two\n\n> quoted\n\n```\nlet x = 1;\n```\n\nEnd";
    expect(markdownPlainText(markdown)).toBe("Title one two quoted let x = 1; End");
  });

  it("keeps an image's alt text and a table's cells, and drops raw HTML tags", () => {
    const markdown = "![a cone](cone.png) <b>bold</b>\n\n| a | b |\n| - | - |\n| 1 | 2 |";
    expect(markdownPlainText(markdown)).toBe("a cone bold a b 1 2");
  });

  it("keeps a line break as a space", () => {
    expect(markdownPlainText("first  \nsecond")).toBe("first second");
  });

  it("returns short text whole, and cuts long text at a word", () => {
    expect(markdownPlainText("**short**", 10)).toBe("short");
    expect(markdownPlainText("one two three four", 12)).toBe("one two…");
  });

  it("cuts inside a word longer than the limit", () => {
    expect(markdownPlainText("x".repeat(20), 10)).toBe(`${"x".repeat(9)}…`);
  });

  it("measures the limit on the text after the markdown is left out", () => {
    expect(markdownPlainText("**ab** **cd**", 5)).toBe("ab cd");
  });
});
