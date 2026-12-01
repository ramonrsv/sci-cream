import { describe, expect, test } from "vitest";

import { bibliography } from "./bibliography";

describe("bibliography", () => {
  test("holds both files' entries, the literature from 1 and the ingredients from 500", () => {
    expect(bibliography.has("1")).toBe(true);
    expect(bibliography.has("500")).toBe(true);
  });

  test("holds each definition as one line", () => {
    for (const definition of bibliography.values()) expect(definition).toMatch(/^[^\n]+$/);
  });
});
