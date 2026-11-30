import { describe, it, expect, vi } from "vitest";

import { OG_IMAGE, SITE_URL } from "@/lib/site";

// The renderer is Next's to test; these tests cover what the card is given
vi.mock("next/og", () => ({ ImageResponse: vi.fn() }));

const { default: OpenGraphImage, alt, size, contentType } = await import("./opengraph-image");
const { ImageResponse } = await import("next/og");

describe("opengraph-image", () => {
  it("is served where pageMetadata points every page's og:image", () => {
    // This file, at the app's root, is served at `/opengraph-image`
    expect(new URL(OG_IMAGE.url, SITE_URL).pathname).toBe("/opengraph-image");
  });

  it("describes itself as pageMetadata does", () => {
    expect(alt).toBe(OG_IMAGE.alt);
    expect(size).toEqual({ width: OG_IMAGE.width, height: OG_IMAGE.height });
    expect(contentType).toBe("image/png");
  });

  it("draws at its size, in both Geist weights it uses", () => {
    OpenGraphImage();
    const [, options] = vi.mocked(ImageResponse).mock.calls[0];
    expect(options).toMatchObject(size);
    expect(options?.fonts?.map(({ name, weight }) => [name, weight])).toEqual([
      ["Geist", 600],
      ["Geist", 400],
    ]);
  });
});
