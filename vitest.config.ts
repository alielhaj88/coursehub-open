import { defineConfig } from "vitest/config";
import path from "node:path";
export default defineConfig({
  test: { environment: "node", include: ["src/**/*.test.ts"] },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      // load.ts imports "server-only", which throws outside a React Server Components build.
      "server-only": path.resolve(__dirname, "src/test/empty.ts"),
    },
  },
});
