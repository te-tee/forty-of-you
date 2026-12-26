import { defineConfig } from "vitest/config";
import { originsFor } from "./packages/agent-site/src/origins.ts";

export default defineConfig({
  // What the build of the main site fills in.
  define: { __SITE__: JSON.stringify("forty"), __ORIGINS__: JSON.stringify(originsFor("local")) },
  test: {
    // Two files start the companies' servers, which have fixed addresses.
    fileParallelism: false,
    include: ["tests/**/*.test.ts", "packages/**/*.test.ts", "apps/**/*.test.ts"],
  },
});
