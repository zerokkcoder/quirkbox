import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    // Production builds for the pre-commit SEO gate live here so `next dev`
    // never invalidates them; they are generated output, not source.
    ".next-build/**",
    ".next-test/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Vendored Tesseract / ONNX Runtime assets — third-party JS, not source.
    "public/tesseract/**",
    "public/ocr/**",
  ]),
  {
    // Vendored from the mapcn registry — it intentionally updates refs during
    // render and syncs some state inside effects, so the strict react-hooks
    // rules are relaxed for this file only.
    files: ["src/components/ui/map.tsx"],
    rules: {
      "react-hooks/refs": "off",
      "react-hooks/set-state-in-effect": "off",
    },
  },
]);

export default eslintConfig;
