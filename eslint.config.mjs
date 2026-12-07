import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    "scripts/dc-extras/**",
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Parallel local build folders (NEXT_DIST_DIR), the design mockups' helper scripts, browser QA output.
    ".next-*/**",
    "design/**",
    ".playwright-mcp/**",
  ]),
]);

export default eslintConfig;
