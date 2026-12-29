import { describe, expect, it } from "vitest";

import { jpegHead, pngHead, webpExtended, webpLossless, webpLossy } from "@/__tests__/image-heads";
import { pngSize, rasterSize } from "@/lib/image-size";

/** The text Git LFS leaves in place of a file it hasn't fetched. */
const LFS_POINTER = Buffer.from("version https://git-lfs.github.com/spec/v1\n");

describe("pngSize", () => {
  it("reads a PNG's size", () => {
    expect(pngSize(pngHead(640, 480), "/x.png")).toEqual({ width: 640, height: 480 });
  });

  it("fails on anything else, naming the image", () => {
    for (const file of [LFS_POINTER, jpegHead(640, 480)]) {
      expect(() => pngSize(file, "/x.png")).toThrow(
        "Not a PNG, or a Git LFS pointer left unfetched: /x.png",
      );
    }
  });
});

describe("rasterSize", () => {
  it.each([
    ["PNG", pngHead(640, 480)],
    ["JPEG", jpegHead(640, 480)],
    ["lossy WebP", webpLossy(640, 480)],
    ["lossless WebP", webpLossless(640, 480)],
    ["extended WebP", webpExtended(640, 480)],
  ])("reads the size of a %s", (_, file) => {
    expect(rasterSize(file, "/x")).toEqual({ width: 640, height: 480 });
  });

  it("fails on a file of another kind, naming the image", () => {
    for (const file of [LFS_POINTER, Buffer.from("GIF89a"), Buffer.alloc(0)]) {
      expect(() => rasterSize(file, "/x.png")).toThrow(
        "Not a PNG, JPEG, or WebP, or a Git LFS pointer left unfetched: /x.png",
      );
    }
  });

  it("fails on a JPEG that ends before its frame", () => {
    expect(() => rasterSize(jpegHead(640, 480).subarray(0, 20), "/x.jpg")).toThrow(
      "JPEG without a frame: /x.jpg",
    );
  });
});
