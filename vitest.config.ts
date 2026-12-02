import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    restoreMocks: true,
    projects: [
      {
        test: {
          name: "unit",
          environment: "node",
          include: ["src/**/*.test.ts"],
          restoreMocks: true,
        },
      },
      {
        test: {
          name: "integration",
          environment: "node",
          include: ["test/**/*.test.ts", "scripts/**/*.test.ts"],
          restoreMocks: true,
          testTimeout: 30000,
          hookTimeout: 30000,
          // One shared Postgres: parallel integration files make delta-based
          // before/after counters race against another worker's writes.
          fileParallelism: false,
          sequence: { concurrent: false },
        },
      },
    ],
  },
});
