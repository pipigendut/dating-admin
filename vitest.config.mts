import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // The "@/..." imports from tsconfig.json.
    tsconfigPaths: true,
    alias: {
      // Outside React Server Components "server-only" throws on import; the
      // server modules under test are plain functions, so treat it as empty.
      "server-only": fileURLToPath(new URL("./node_modules/server-only/empty.js", import.meta.url)),
    },
  },
  test: {
    // Server code runs in Node; component tests opt into jsdom per file.
    environment: "node",
    setupFiles: ["./vitest.setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    restoreMocks: true,
    unstubEnvs: true,
    unstubGlobals: true,
  },
});
