import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";

import { readJsonLd } from "@/__tests__/unit/json-ld";

import { JsonLd } from "./json-ld";

afterEach(() => cleanup());

describe("JsonLd", () => {
  it("renders the data as a JSON-LD script", () => {
    const data = { "@context": "https://schema.org", "@type": "WebSite", name: "Sci-Cream" };
    const { container } = render(<JsonLd data={data} />);
    expect(readJsonLd(container)).toEqual([data]);
  });

  it("escapes `<`, so no string can close the script tag", () => {
    const data = { name: "</script><b>bold</b>" };
    const { container } = render(<JsonLd data={data} />);
    const script = container.querySelector("script");
    expect(script?.innerHTML).not.toContain("<");
    expect(readJsonLd(container)).toEqual([data]);
  });
});
