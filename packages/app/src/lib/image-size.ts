/**
 * Sizes of image files, read from their headers, so a page can hold an image's place before it
 * loads. A `src` only names the image in an error.
 */

import { verify } from "@/lib/util";

/** An image's size in pixels. */
export interface ImageSize {
  width: number;
  height: number;
}

/** The eight bytes every PNG opens with. */
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/**
 * A PNG's size in pixels, read from its `IHDR` chunk, which the format puts first.
 *
 * Anything else throws, such as the text pointer Git LFS leaves in place of an unfetched file.
 */
export function pngSize(png: Buffer, src: string): ImageSize {
  verify(
    png.subarray(0, 8).equals(PNG_SIGNATURE) && png.toString("latin1", 12, 16) === "IHDR",
    `Not a PNG, or a Git LFS pointer left unfetched: ${src}`,
  );
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

/** A JPEG's size in pixels, read from its first start-of-frame segment. */
function jpegSize(jpeg: Buffer, src: string): ImageSize {
  let offset = 2;
  while (offset + 9 <= jpeg.length && jpeg[offset] === 0xff) {
    const marker = jpeg[offset + 1];
    // SOF0 to SOF15, less DHT, JPG, and DAC, which share their range of markers
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { width: jpeg.readUInt16BE(offset + 7), height: jpeg.readUInt16BE(offset + 5) };
    }
    offset += 2 + jpeg.readUInt16BE(offset + 2);
  }
  throw new Error(`JPEG without a frame: ${src}`);
}

/** A WebP's size in pixels, read from its first chunk: lossy, lossless, or extended. */
function webpSize(webp: Buffer, src: string): ImageSize {
  switch (webp.toString("latin1", 12, 16)) {
    case "VP8 ":
      return { width: webp.readUInt16LE(26) & 0x3fff, height: webp.readUInt16LE(28) & 0x3fff };
    case "VP8L": {
      const bits = webp.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
    }
    case "VP8X":
      return { width: webp.readUIntLE(24, 3) + 1, height: webp.readUIntLE(27, 3) + 1 };
    default:
      throw new Error(`WebP of an unknown kind: ${src}`);
  }
}

/**
 * A PNG's, JPEG's, or WebP's size in pixels, from its header.
 *
 * Anything else throws, such as the text pointer Git LFS leaves in place of an unfetched file.
 */
export function rasterSize(image: Buffer, src: string): ImageSize {
  if (image.subarray(0, 8).equals(PNG_SIGNATURE)) return pngSize(image, src);
  if (image[0] === 0xff && image[1] === 0xd8) return jpegSize(image, src);
  if (image.toString("latin1", 0, 4) === "RIFF" && image.toString("latin1", 8, 12) === "WEBP") {
    return webpSize(image, src);
  }
  throw new Error(`Not a PNG, JPEG, or WebP, or a Git LFS pointer left unfetched: ${src}`);
}
