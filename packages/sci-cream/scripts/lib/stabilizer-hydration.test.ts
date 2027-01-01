import { describe, expect, test } from "vitest";

import { stabilization } from "../../src/ts/constants";
import { stabilizerHydration } from "./stabilizer-hydration";

describe("stabilizerHydration", () => {
  test("titles each row with its temperature, or as cold water", () => {
    const svg = stabilizerHydration({
      ...stabilization,
      HYDRATION_TEMP_GELATIN: { start: 45, end: 65 },
      HYDRATION_TEMP_TARA_GUM: 75,
    });
    expect(svg).toContain("<title>Gelatin: hydrates at 45-65°C</title>");
    expect(svg).toContain("<title>Tara gum: hydrates at 75°C</title>");
    expect(svg).toContain("<title>Guar gum: hydrates in cold water</title>");
  });

  test("gives every theme color a fallback, for the file opened by itself", () => {
    expect(stabilizerHydration(stabilization)).not.toMatch(/var\(--[\w-]+\)/);
  });
});
