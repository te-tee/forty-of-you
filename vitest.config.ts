import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Two files start the companies' servers, which have fixed addresses.
    fileParallelism: false,
    include: ["tests/**/*.test.ts", "packages/**/*.test.ts", "apps/**/*.test.ts"],
  },
});
