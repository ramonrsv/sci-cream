import { describe, it, expect, vi } from "vitest";

import { OG_IMAGE, SITE_URL } from "@/lib/site";

// The renderer is Next's to test; these tests cover what the card is given
vi.mock("next/og", () => ({ ImageResponse: vi.fn() }));
vi.mock("node:fs/promises", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs/promises")>();
  return { ...actual, readFile: vi.fn(actual.readFile) };
});

const { readFile } = await import("node:fs/promises");
const { default: OpenGraphImage, alt, size, contentType } = await import("./opengraph-image");
const { ImageResponse } = await import("next/og");
// Counted before any test draws the card
const readsOnImport = vi.mocked(readFile).mock.calls.length;

describe("opengraph-image", () => {
  it("reads no files on import, as every page imports it for its metadata", () => {
    expect(readsOnImport).toBe(0);
  });

  it("is served where pageMetadata points every page's og:image", () => {
    // This file, at the app's root, is served at `/opengraph-image`
    expect(new URL(OG_IMAGE.url, SITE_URL).pathname).toBe("/opengraph-image");
  });

  it("describes itself as pageMetadata does", () => {
    expect(alt).toBe(OG_IMAGE.alt);
    expect(size).toEqual({ width: OG_IMAGE.width, height: OG_IMAGE.height });
    expect(contentType).toBe("image/png");
  });

  it("draws at its size, in both Geist weights it uses", async () => {
    await OpenGraphImage();
    const [, options] = vi.mocked(ImageResponse).mock.calls[0];
    expect(options).toMatchObject(size);
    expect(options?.fonts?.map(({ name, weight }) => [name, weight])).toEqual([
      ["Geist", 600],
      ["Geist", 400],
    ]);
  });
});
