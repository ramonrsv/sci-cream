import { describe, expect, test } from "vitest";

import { pod } from "../../src/ts/constants";
import { artificialSweeteners } from "./artificial-sweeteners";

describe("artificialSweeteners", () => {
  test("titles each row with its value against sucrose's, and its range", () => {
    const SUCRALOSE_RANGE = { start: 50_000, end: 70_000 };
    const svg = artificialSweeteners({ ...pod, SUCRALOSE: 65_000, SUCRALOSE_RANGE });
    expect(svg).toContain(
      "<title>Sucralose: 650× as sweet as sucrose; reported from 500 to 700</title>",
    );
  });

  test.each([{ SACCHARIN: 81_000 }, { SACCHARIN_RANGE: { start: 20_000, end: 81_000 } }])(
    "throws when %o is off the chart",
    (value) => {
      expect(() => artificialSweeteners({ ...pod, ...value })).toThrow(
        /SACCHARIN, up to 810 times, is off the chart/,
      );
    },
  );

  test("gives every theme color a fallback, for the file opened by itself", () => {
    expect(artificialSweeteners(pod)).not.toMatch(/var\(--[\w-]+\)/);
  });
});
