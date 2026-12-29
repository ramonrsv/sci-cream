/** Heads of image files, holding no pixels, for tests that only read an image's size. */

/** The head of a PNG of `width` x `height`, as far as its `IHDR` size: all a size takes. */
export function pngHead(width: number, height: number): Buffer<ArrayBuffer> {
  const png = Buffer.alloc(24);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(png);
  png.writeUInt32BE(13, 8);
  png.write("IHDR", 12, "latin1");
  png.writeUInt32BE(width, 16);
  png.writeUInt32BE(height, 20);
  return png;
}

/** The head of a baseline JPEG of `width` x `height`: its JFIF segment, then its frame's. */
export function jpegHead(width: number, height: number): Buffer<ArrayBuffer> {
  const app0 = [0xff, 0xe0, 0x00, 0x10, ...Buffer.from("JFIF\0"), 1, 1, 0, 0, 1, 0, 1, 0, 0];
  const sof0 = [0xff, 0xc0, 0x00, 0x11, 8, height >> 8, height & 0xff, width >> 8, width & 0xff];
  return Buffer.from([0xff, 0xd8, ...app0, ...sof0, 3]);
}

/** The head of a WebP whose first chunk is `chunk`, with `payload` at the chunk's data. */
function webpHead(chunk: string, payload: Buffer): Buffer<ArrayBuffer> {
  const head = Buffer.alloc(20 + payload.length);
  head.write("RIFF", 0, "latin1");
  head.write("WEBP", 8, "latin1");
  head.write(chunk, 12, "latin1");
  payload.copy(head, 20);
  return head;
}

/** A lossy WebP of `width` x `height`: its size follows the frame tag and start code. */
export function webpLossy(width: number, height: number): Buffer<ArrayBuffer> {
  const data = Buffer.alloc(10);
  data.writeUInt16LE(width, 6);
  data.writeUInt16LE(height, 8);
  return webpHead("VP8 ", data);
}

/** A lossless WebP of `width` x `height`: each less one, 14 bits apiece, after the signature. */
export function webpLossless(width: number, height: number): Buffer<ArrayBuffer> {
  const data = Buffer.alloc(5);
  data[0] = 0x2f;
  data.writeUInt32LE((width - 1) | ((height - 1) << 14), 1);
  return webpHead("VP8L", data);
}

/** An extended WebP of `width` x `height`: each less one, 24 bits apiece, after the flags. */
export function webpExtended(width: number, height: number): Buffer<ArrayBuffer> {
  const data = Buffer.alloc(10);
  data.writeUIntLE(width - 1, 4, 3);
  data.writeUIntLE(height - 1, 7, 3);
  return webpHead("VP8X", data);
}
