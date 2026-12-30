import { describe, expect, test } from "vitest";

import { pac, pod } from "../../src/ts/constants";
import { sweetenerMap } from "./sweetener-map";

/** Where the map puts the dot of the sweetener `name`. */
function positionOf(svg: string, name: string): { x: number; y: number } {
  const mark = new RegExp(`translate\\(([\\d.]+) ([\\d.]+)\\)">\\s*<title>${name}:`).exec(svg);
  if (mark === null) throw new Error(`No dot for ${name}`);
  return { x: Number(mark[1]), y: Number(mark[2]) };
}

describe("sweetenerMap", () => {
  test("puts a sweeter sweetener further right, and one that depresses more higher up", () => {
    const svg = sweetenerMap({ pod, pac });
    const [sucrose, fructose] = [positionOf(svg, "Sucrose"), positionOf(svg, "Fructose")];
    expect(fructose.x).toBeGreaterThan(sucrose.x);
    expect(fructose.y).toBeLessThan(sucrose.y);
  });

  test("titles each dot with its values", () => {
    const svg = sweetenerMap({ pod: { ...pod, GLUCOSE: 80 }, pac: { ...pac, GLUCOSE: 190.04 } });
    expect(svg).toContain("<title>Glucose: POD 80, PAC 190</title>");
  });

  test.each([
    ["FRUCTOSE", { pod: { ...pod, FRUCTOSE: 201 }, pac }],
    ["GLYCERIN", { pod, pac: { ...pac, GLYCERIN: 401 } }],
    ["MALTITOL", { pod, pac: { ...pac, MALTITOL: 49 } }],
  ])("throws when %s is off an axis", (name, values) => {
    expect(() => sweetenerMap(values)).toThrow(new RegExp(`${name}, .* is off the sweetener map`));
  });

  test("gives every theme color a fallback, for the file opened by itself", () => {
    expect(sweetenerMap({ pod, pac })).not.toMatch(/var\(--[\w-]+\)/);
  });
});
