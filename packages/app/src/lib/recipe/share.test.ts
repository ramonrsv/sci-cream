import { describe, it, expect } from "vitest";
import { deflateRawSync } from "node:zlib";

import type { LightRecipe } from "@workspace/sci-cream";

import { RECIPE_TOTAL_ROWS } from "@/lib/styles/sizes";
import {
  MAX_DECODED_BYTES,
  MAX_ENCODED_CHARS,
  MAX_SHARE_NAME_CHARS,
  MAX_SHARE_SPECS,
  MAX_SHARE_VERSION_CHARS,
  SHARE_PAYLOAD_VERSION,
  ShareError,
  ShareErrorKind,
  decodeSharePayload,
  encodeSharePayload,
  findShareLinkProblem,
  findUserDefinedShareNames,
  makeEmbedSnippet,
  makeSharePayload,
  makeSharedRecipe,
  makeShareUrl,
  type SharePayload,
} from "./share";

/** Encode an arbitrary JSON value through the real pipeline, bypassing payload validation. */
async function encodeRaw(value: unknown): Promise<string> {
  return encodeSharePayload(value as SharePayload);
}

const ROWS: LightRecipe = [
  ["3.25% Milk", 500],
  ["Sucrose", 100],
];

/** Comments far past the 2,000 characters a link once capped them at, as saved ones can be. */
const LONG_COMMENTS = "Let the mix ripen overnight, then churn it as cold as it goes. ".repeat(160);

/** `length` letters that deflate hardly at all, from a fixed seed so every run is the same. */
function incompressibleText(length: number): string {
  let seed = 1;
  return Array.from({ length }, () => {
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
    return String.fromCharCode(33 + ((seed >>> 16) % 94));
  }).join("");
}

describe("makeSharePayload", () => {
  it("omits zero evaporation, empty comments, and empty spec lists", () => {
    expect(makeSharePayload("A", ROWS)).toEqual({ v: SHARE_PAYLOAD_VERSION, n: "A", r: ROWS });
    expect(makeSharePayload("A", ROWS, 0, "", [])).toEqual({
      v: SHARE_PAYLOAD_VERSION,
      n: "A",
      r: ROWS,
    });
  });

  it("keeps evaporation, comments, and specs when present", () => {
    const spec = { name: "X" };
    expect(makeSharePayload("A", ROWS, 25, "Ripen overnight.", [spec])).toEqual({
      v: SHARE_PAYLOAD_VERSION,
      n: "A",
      r: ROWS,
      e: 25,
      c: "Ripen overnight.",
      s: [spec],
    });
  });

  it("omits the version label unless explicitly passed", () => {
    expect(makeSharePayload("A", ROWS, undefined, undefined, undefined, "")).toEqual({
      v: SHARE_PAYLOAD_VERSION,
      n: "A",
      r: ROWS,
    });
  });

  it("keeps the version label when present", () => {
    expect(makeSharePayload("A", ROWS, undefined, undefined, undefined, "3.1")).toEqual({
      v: SHARE_PAYLOAD_VERSION,
      n: "A",
      r: ROWS,
      vn: "3.1",
    });
  });
});

describe("encodeSharePayload / decodeSharePayload", () => {
  it("round-trips a minimal payload", async () => {
    const payload = makeSharePayload("Strawberry Sorbet", ROWS);
    const encoded = await encodeSharePayload(payload);
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/); // base64url alphabet, URL-fragment safe
    await expect(decodeSharePayload(encoded)).resolves.toEqual(payload);
  });

  it("round-trips evaporation, comments, and inlined specs", async () => {
    const spec = { DairySimpleSpec: { name: "My Milk", fat: 3.8 } };
    const payload = makeSharePayload("Base", ROWS, 42.5, "Age 12 h at 4 °C.", [spec]);
    await expect(decodeSharePayload(await encodeSharePayload(payload))).resolves.toEqual(payload);
  });

  it("round-trips a version label", async () => {
    const payload = makeSharePayload("Base", ROWS, undefined, undefined, undefined, "3.1");
    await expect(decodeSharePayload(await encodeSharePayload(payload))).resolves.toEqual(payload);
  });

  it("stays comfortably within URL limits for a full-size recipe", async () => {
    const rows: LightRecipe = Array.from({ length: RECIPE_TOTAL_ROWS }, (_, i) => [
      `Some Rather Long Ingredient Name ${i}`,
      123.45 + i,
    ]);
    const encoded = await encodeSharePayload(makeSharePayload("A Recipe Name", rows));
    expect(encoded.length).toBeLessThan(2000);
  });

  it("drops unknown extra fields on decode", async () => {
    const encoded = await encodeRaw({ v: SHARE_PAYLOAD_VERSION, n: "A", r: ROWS, x: "extra" });
    await expect(decodeSharePayload(encoded)).resolves.toEqual({
      v: SHARE_PAYLOAD_VERSION,
      n: "A",
      r: ROWS,
    });
  });

  it("upgrades a v1 payload to the current version", async () => {
    const encoded = await encodeRaw({ v: 1, n: "A", r: ROWS, e: 25 });
    await expect(decodeSharePayload(encoded)).resolves.toEqual(makeSharePayload("A", ROWS, 25));
  });

  it("renames the cacao_solids of a v1 payload's chocolate specs to cocoa_solids", async () => {
    const dairy = { name: "My Milk", category: "Dairy", DairySimpleSpec: { fat: 3.8 } };
    const v1Specs = [
      { name: "D", category: "Chocolate", ChocolateSpec: { cacao_solids: 70, sugars: 30 } },
      { name: "P", category: "Chocolate", CocoaPowderSpec: { cacao_solids: 97, cocoa_butter: 20 } },
      { name: "L", category: "Chocolate", ChocolateLabelSpec: { cacao_solids: { min: 70 } } },
      { name: "C", category: "Chocolate", CocoaPowderSpec: { cocoa_butter: 10 } },
      dairy,
    ];
    const { s } = await decodeSharePayload(await encodeRaw({ v: 1, n: "A", r: ROWS, s: v1Specs }));
    expect(s).toEqual([
      { name: "D", category: "Chocolate", ChocolateSpec: { cocoa_solids: 70, sugars: 30 } },
      { name: "P", category: "Chocolate", CocoaPowderSpec: { cocoa_solids: 97, cocoa_butter: 20 } },
      { name: "L", category: "Chocolate", ChocolateLabelSpec: { cocoa_solids: { min: 70 } } },
      { name: "C", category: "Chocolate", CocoaPowderSpec: { cocoa_butter: 10 } },
      dairy,
    ]);
  });

  it("leaves the specs of a current payload as they are", async () => {
    const spec = { name: "D", category: "Chocolate", ChocolateSpec: { cacao_solids: 70 } };
    const payload = makeSharePayload("A", ROWS, undefined, undefined, [spec]);
    await expect(decodeSharePayload(await encodeSharePayload(payload))).resolves.toEqual(payload);
  });

  it("rejects truncated and corrupted payloads as Invalid", async () => {
    const encoded = await encodeSharePayload(makeSharePayload("A", ROWS));
    for (const bad of [encoded.slice(0, 10), `${encoded}!!!`, "not-a-payload", ""]) {
      await expect(decodeSharePayload(bad)).rejects.toMatchObject({ kind: ShareErrorKind.Invalid });
    }
  });

  it("rejects a newer payload version as UnknownVersion", async () => {
    const encoded = await encodeRaw({ v: SHARE_PAYLOAD_VERSION + 1, n: "A", r: ROWS });
    await expect(decodeSharePayload(encoded)).rejects.toMatchObject({
      kind: ShareErrorKind.UnknownVersion,
    });
  });

  it("rejects non-integer or missing versions as Invalid", async () => {
    for (const v of [undefined, "1", 1.5, 0, -1]) {
      const encoded = await encodeRaw({ v, n: "A", r: ROWS });
      await expect(decodeSharePayload(encoded)).rejects.toMatchObject({
        kind: ShareErrorKind.Invalid,
      });
    }
  });

  it("rejects malformed payload shapes as Invalid", async () => {
    const cases: unknown[] = [
      [1, 2, 3], // not an object
      { v: 1, n: 42, r: ROWS }, // name not a string
      { v: 1, n: "x".repeat(MAX_SHARE_NAME_CHARS + 1), r: ROWS }, // name too long
      { v: 1, n: "A" }, // rows missing
      { v: 1, n: "A", r: [] }, // rows empty
      { v: 1, n: "A", r: [["", 1]] }, // empty ingredient name
      { v: 1, n: "A", r: [["Sucrose"]] }, // row not a pair
      { v: 1, n: "A", r: [["Sucrose", -1]] }, // negative quantity
      { v: 1, n: "A", r: [["Sucrose", null]] }, // non-numeric quantity
      { v: 1, n: "A", r: Array.from({ length: RECIPE_TOTAL_ROWS + 1 }, () => ["S", 1]) },
      { v: 1, n: "A", r: ROWS, e: -1 }, // negative evaporation
      { v: 1, n: "A", r: ROWS, e: "5" }, // non-numeric evaporation
      { v: 1, n: "A", r: ROWS, c: 42 }, // comments not a string
      { v: 1, n: "A", r: ROWS, s: {} }, // specs not an array
      { v: 1, n: "A", r: ROWS, s: Array.from({ length: MAX_SHARE_SPECS + 1 }, () => ({})) },
      { v: 1, n: "A", r: ROWS, vn: 42 }, // version label not a string
      { v: 1, n: "A", r: ROWS, vn: "x".repeat(MAX_SHARE_VERSION_CHARS + 1) }, // too long
    ];
    for (const value of cases) {
      await expect(decodeSharePayload(await encodeRaw(value))).rejects.toMatchObject({
        kind: ShareErrorKind.Invalid,
      });
    }
  });

  it("rejects non-JSON quantities like Infinity as Invalid", async () => {
    // JSON.stringify turns non-finite numbers into null, so exercise these via raw JSON text
    // pushed through an equivalent deflate + base64url pipeline (JSON.parse rejects the token).
    const encoded = deflateRawSync('{"v":1,"n":"A","r":[["Sucrose",Infinity]]}').toString(
      "base64url",
    );
    await expect(decodeSharePayload(encoded)).rejects.toMatchObject({
      kind: ShareErrorKind.Invalid,
    });
  });

  it("rejects over-long encoded input as TooLarge before decoding", async () => {
    await expect(decodeSharePayload("A".repeat(MAX_ENCODED_CHARS + 1))).rejects.toMatchObject({
      kind: ShareErrorKind.TooLarge,
    });
  });

  it("round-trips comments of any length within the size caps", async () => {
    expect(LONG_COMMENTS.length).toBeGreaterThan(2000);
    const payload = makeSharePayload("A", ROWS, undefined, LONG_COMMENTS);
    await expect(decodeSharePayload(await encodeSharePayload(payload))).resolves.toEqual(payload);
  });

  it("rejects payloads that inflate beyond the decoded-size cap as TooLarge", async () => {
    // Highly compressible: far larger than MAX_DECODED_BYTES raw, tiny once deflated.
    const bomb = { v: 1, n: "A", r: ROWS, s: ["y".repeat(MAX_DECODED_BYTES * 4)] };
    const encoded = await encodeRaw(bomb);
    expect(encoded.length).toBeLessThan(MAX_ENCODED_CHARS);
    await expect(decodeSharePayload(encoded)).rejects.toMatchObject({
      kind: ShareErrorKind.TooLarge,
    });
  });
});

describe("findShareLinkProblem", () => {
  /** The problem, if any, with the link for `payload`, encoded for real. */
  async function problemOf(payload: SharePayload) {
    return findShareLinkProblem(payload, await encodeSharePayload(payload));
  }

  it("finds none for a link that opens, long comments included", async () => {
    await expect(problemOf(makeSharePayload("A", ROWS))).resolves.toBeUndefined();
    const payload = makeSharePayload("A", ROWS, undefined, LONG_COMMENTS);
    await expect(problemOf(payload)).resolves.toBeUndefined();
  });

  it("finds a link too long to open TooLarge, as decoding it does", async () => {
    const payload = makeSharePayload("A", ROWS, undefined, incompressibleText(MAX_ENCODED_CHARS));
    const encoded = await encodeSharePayload(payload);
    expect(findShareLinkProblem(payload, encoded)).toBe(ShareErrorKind.TooLarge);
    await expect(decodeSharePayload(encoded)).rejects.toMatchObject({
      kind: ShareErrorKind.TooLarge,
    });
  });

  it("finds a payload that inflates past the decoded-size cap TooLarge", async () => {
    const payload = makeSharePayload("A", ROWS, undefined, "y".repeat(MAX_DECODED_BYTES));
    await expect(problemOf(payload)).resolves.toBe(ShareErrorKind.TooLarge);
  });

  it("finds a name or version past its cap Invalid, as decoding it does", async () => {
    const longName = makeSharePayload("x".repeat(MAX_SHARE_NAME_CHARS + 1), ROWS);
    const longVersion = makeSharePayload(
      "A",
      ROWS,
      undefined,
      undefined,
      undefined,
      "1".repeat(40),
    );
    for (const payload of [longName, longVersion]) {
      const encoded = await encodeSharePayload(payload);
      expect(findShareLinkProblem(payload, encoded)).toBe(ShareErrorKind.Invalid);
      await expect(decodeSharePayload(encoded)).rejects.toMatchObject({
        kind: ShareErrorKind.Invalid,
      });
    }
  });
});

describe("makeSharedRecipe", () => {
  it("seeds the upgraded chocolate specs of a v1 payload", async () => {
    const spec = {
      name: "My Dark Chocolate",
      category: "Chocolate",
      ChocolateSpec: { cacao_solids: 70, sugars: 30 },
    };
    const encoded = await encodeRaw({ v: 1, n: "A", r: [["My Dark Chocolate", 100]], s: [spec] });
    expect(makeSharedRecipe(await decodeSharePayload(encoded))).toMatchObject({
      status: "ready",
      allResolved: true,
    });
  });
});

describe("ShareError", () => {
  it("carries a user-facing message per kind", () => {
    expect(new ShareError(ShareErrorKind.Invalid).message).toMatch(/invalid or corrupted/);
    expect(new ShareError(ShareErrorKind.TooLarge).message).toMatch(/maximum supported size/);
    expect(new ShareError(ShareErrorKind.UnknownVersion).message).toMatch(/newer version/);
    expect(new ShareError(ShareErrorKind.InvalidSpec).message).toMatch(/invalid ingredient spec/);
  });
});

describe("findUserDefinedShareNames", () => {
  it("returns row names present in the user's specs, deduplicated in row order", () => {
    const rows: LightRecipe = [
      ["Built-in", 1],
      ["My Blend", 2],
      ["My Milk", 3],
      ["My Blend", 4],
    ];
    const names = findUserDefinedShareNames(rows, ["My Milk", "My Blend", "Unused Spec"]);
    expect(names).toEqual(["My Blend", "My Milk"]);
  });

  it("returns empty when no rows use user-defined ingredients", () => {
    expect(findUserDefinedShareNames(ROWS, [])).toEqual([]);
  });
});

describe("share URLs", () => {
  it("builds viewer and embed URLs with the payload in the fragment", () => {
    expect(makeShareUrl("abc", "https://x.test")).toBe("https://x.test/share#abc");
    expect(makeShareUrl("abc", "https://x.test", true)).toBe("https://x.test/share/embed#abc");
  });

  it("builds an iframe snippet around the embed URL", () => {
    expect(makeEmbedSnippet("https://x.test/share/embed#abc")).toBe(
      '<iframe src="https://x.test/share/embed#abc" width="600" height="675"></iframe>',
    );
  });

  it("escapes the `&`s between the embed URL's query params", () => {
    expect(makeEmbedSnippet("https://x.test/share/embed?name=A+%26+B&author=C")).toBe(
      '<iframe src="https://x.test/share/embed?name=A+%26+B&amp;author=C" width="600"' +
        ' height="675"></iframe>',
    );
  });
});
