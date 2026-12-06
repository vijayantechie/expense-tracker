import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Run tests in UTC so date results are the same on every computer.
process.env.TZ = "UTC";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./", import.meta.url)) } },
  test: { environment: "node", include: ["tests/**/*.test.ts"] },
});
