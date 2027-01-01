import { test } from "@playwright/test";

import { measureReferences } from "@/__benches__/e2e/reference";
import { allBenchmarkResultsForUpload } from "@/__benches__/e2e/util";

test.describe("Reference Benchmarks", () => {
  test("should time code that never changes", async ({ page }) => {
    allBenchmarkResultsForUpload.push(...(await measureReferences(page)));
  });
});
