import { describe, it, expect } from "vitest";

import { pageMetadata } from "@/lib/metadata";

describe("pageMetadata", () => {
  it("credits the page to its path, for search engines and link previews alike", () => {
    const metadata = pageMetadata({ title: "Sugars", description: "Sweet.", path: "/a/b" });
    expect(metadata).toEqual({
      title: "Sugars",
      description: "Sweet.",
      alternates: { canonical: "/a/b" },
      openGraph: { title: "Sugars", description: "Sweet.", url: "/a/b" },
    });
  });
});
