import { defineConfig, coverageConfigDefaults } from "vitest/config";

import wasm from "vite-plugin-wasm";
import topLevelAwait from "vite-plugin-top-level-await";

export default defineConfig({
  plugins: [wasm(), topLevelAwait()],
  test: {
    reporters: "verbose",
    coverage: {
      enabled: true,
      include: ["src/ts/**/*.{ts,js}"],
      exclude: [...coverageConfigDefaults.exclude, "*.config.ts", "*.config.mjs"],
    },
  },
});
