import { defineConfig } from "tsup";
import { copyFileSync } from "fs";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm", "cjs"],
  dts: true,
  clean: true,
  sourcemap: true,
  onSuccess: async () => {
    copyFileSync("src/cjk-letter-spacing.css", "dist/cjk-letter-spacing.css");
  },
});
