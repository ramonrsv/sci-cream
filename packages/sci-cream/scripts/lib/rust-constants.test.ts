import path from "node:path";

import { describe, expect, test } from "vitest";

import { constantsToTs, parseModule, readModuleDir, valueToTs } from "./rust-constants";

/** `rows` as the lines of a Rust file. */
const lines = (...rows: string[]) => `${rows.join("\n")}\n`;

/** The TypeScript of the one constant that `rows` declare. */
function toTs(...rows: string[]): string {
  const [constant] = parseModule(lines("//! M", "", "/// A", ...rows), ["m"]).constants.values();
  return valueToTs(constant);
}

describe("parseModule", () => {
  test("reads each constant with its summary as plain text, and the module's", () => {
    const { summary, constants } = parseModule(
      lines(
        "//! [POD](crate::docs#pod) values",
        "//!",
        "//! More.",
        "",
        "/// Strength of [`GUM`], in",
        "/// line with (Cree, 2017)[^6]",
        "///",
        "/// More.",
        '#[doc = include_str!("6.md")]',
        "//",
        "// @todo A note to maintainers",
        "pub const GUM: f64 = 100.0;",
      ),
      ["pod"],
    );
    expect(summary).toBe("POD values");
    expect(constants.get("GUM")?.summary).toBe("Strength of `GUM`, in\nline with (Cree, 2017)");
  });

  test("reads inline modules apart, and skips functions and private constants", () => {
    const { constants, modules } = parseModule(
      lines(
        "//! Densities",
        "",
        "/// Densities of sugars",
        "pub mod sugars {",
        "    /// Glucose's",
        "    pub const GLUCOSE: f64 = 1.54;",
        "}",
        "",
        "/// Water's",
        "pub const WATER: f64 = 0.99823;",
        "const ITERATIONS: usize = 50;",
        "pub const fn double(value: f64) -> f64 {",
        "    value * 2.0",
        "}",
      ),
      ["density"],
    );
    expect([...constants.keys()]).toEqual(["WATER"]);
    const sugars = modules.get("sugars");
    expect(sugars?.summary).toBe("Densities of sugars");
    expect(sugars?.constants.get("GLUCOSE")).toMatchObject({
      summary: "Glucose's",
      declaredIn: ["density", "sugars"],
    });
  });

  test("throws for a constant it can't read", () => {
    const source = lines(
      "//! M",
      "",
      "/// A",
      "pub const A: f64 = 1.0;",
      "pub const B : f64 = 2.0;",
    );
    expect(() => parseModule(source, ["m"])).toThrow(
      "Can't read these constants of constants::m: B",
    );
  });

  test("throws for a constant or module without documentation", () => {
    const constant = lines("//! M", "", "pub const A: f64 = 1.0;");
    expect(() => parseModule(constant, ["m"])).toThrow("constants::m::A has no documentation");
    expect(() => parseModule("", ["m"])).toThrow("constants::m has no documentation");
  });
});

describe("valueToTs", () => {
  test("copies numbers and products as written", () => {
    expect(toTs("pub const A: f64 = -36.740_405;")).toBe("-36.740_405 as number");
    expect(toTs("pub const A: f64 = 1.0e-3;")).toBe("1.0e-3 as number");
    expect(toTs("pub const A: f64 = 200.0 * 100.0;")).toBe("200.0 * 100.0 as number");
  });

  test("converts ranges, arrays, and tuples, dropping their comments", () => {
    expect(toTs("pub const A: Range<f64> = 70.0..80.0;")).toBe(
      "{ start: 70.0 as number, end: 80.0 as number }",
    );
    expect(toTs("pub const A: [f64; 2] = [-0.1, 2.0];")).toBe("[-0.1, 2.0] as readonly number[]");
    const table = [
      "pub const A: [(u32, f64); 2] = [",
      "    (0, 0.0), // Water",
      "    (3, 0.18),",
      "];",
    ];
    expect(toTs(...table).replace(/\s+/g, " ")).toBe(
      "[ [0, 0.0], [3, 0.18], ] as readonly (readonly [number, number])[]",
    );
  });

  test("throws for a value that isn't made of literals", () => {
    expect(() => toTs("pub const A: f64 = B / 2.0;")).toThrow(
      "Can't write constants::m::A in TypeScript: `f64 = B / 2.0`",
    );
    expect(() => toTs("pub const A: [f64; 1] = [B];")).toThrow("constants::m::A");
  });
});

test("constantsToTs documents each module and constant", () => {
  const root = parseModule(
    lines(
      "//! Constants",
      "",
      "/// PAC values",
      "pub mod pac {",
      "    /// Of salt",
      "    pub const SALT: f64 = 585.0;",
      "}",
    ),
    [],
  );
  expect(constantsToTs(root, "https://docs")).toBe(
    lines(
      "/**",
      " * PAC values",
      " *",
      " * @see https://docs/pac/index.html",
      " */",
      "export const pac = {",
      "/**",
      " * Of salt",
      " *",
      " * @see https://docs/pac/constant.SALT.html",
      " */",
      "SALT: 585.0 as number,",
      "} as const;",
    ),
  );
});

test("readModuleDir merges a module that its parent re-exports whole", () => {
  const root = readModuleDir(path.resolve(import.meta.dirname, "../../src/constants"));
  const dairy = root.modules.get("composition")?.modules.get("dairy");
  expect([...(dairy?.modules.keys() ?? [])]).toEqual(["casein", "milk", "whey"]);
  expect(dairy?.constants.get("STD_SATURATED_FAT_IN_MILK_FAT")?.declaredIn).toEqual([
    "composition",
    "dairy",
    "dairy",
  ]);
});
