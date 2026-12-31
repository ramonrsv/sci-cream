import { defineConfig } from "vite";
import path from "path";
import wasm from "vite-plugin-wasm";
import dts from "vite-plugin-dts";

export default defineConfig({
  plugins: [wasm(), dts({ bundleTypes: true, tsconfigPath: "./tsconfig.build.json" })],
  build: {
    lib: {
      entry: {
        index: path.resolve(import.meta.dirname, "src/ts/index.ts"),
        // Apart from the main entry, so the chapters' HTML stays out of client bundles
        reference: path.resolve(import.meta.dirname, "src/ts/reference.ts"),
        // Apart from the main entry, so the bibliography's definitions stay out of client bundles
        bibliography: path.resolve(import.meta.dirname, "src/ts/bibliography.ts"),
        // Apart from the main entry, which loads the WASM, for code that needs only the values
        constants: path.resolve(import.meta.dirname, "src/ts/constants.ts"),
        // Apart from the main entry, which loads the WASM, for pages that only show a spec
        "spec-fields": path.resolve(import.meta.dirname, "src/ts/spec-fields.ts"),
        // Apart from the main entry, which loads the WASM, for code that can't load it
        enums: path.resolve(import.meta.dirname, "src/ts/enums.ts"),
      },
      name: "MyLibrary",
      fileName: (_format, entryName) => `${entryName}.js`,
      formats: ["es"], // this is important
    },
    minify: false, // for demo purposes
    target: "esnext", // this is important as well
    outDir: "dist",
  },
});
