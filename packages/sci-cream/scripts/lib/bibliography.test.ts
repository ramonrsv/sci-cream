import fs from "node:fs";
import path from "node:path";

import { describe, expect, test } from "vitest";

import { BIBLIOGRAPHY_FILES, readBibliography } from "./bibliography";

const PKG_ROOT = path.resolve(import.meta.dirname, "../..");

describe("readBibliography", () => {
  test("reads every definition the files hold", () => {
    const lines = BIBLIOGRAPHY_FILES.flatMap((file) =>
      fs.readFileSync(path.join(PKG_ROOT, file), "utf8").split("\n"),
    );
    const numbers = lines.flatMap((line) => /^\[\^(\d+)\]:/.exec(line)?.[1] ?? []);
    expect([...readBibliography().keys()].sort()).toEqual(numbers.sort());
  });
});
