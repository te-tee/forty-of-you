import react from "@vitejs/plugin-react";
import { whereItRuns } from "@forty/agent-site/hosts";
import { agentSite } from "@forty/agent-site/vite";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const report = (company: string) => JSON.parse(readFileSync(new URL(`../../model/${company}.report.json`, import.meta.url), "utf8"));

const here = (file: string) => fileURLToPath(new URL(file, import.meta.url));

export default defineConfig({
  // The page shows what training measured, straight from the reports.
  define: { __MEASURED__: JSON.stringify({ wrenfield: report("wrenfield"), quillbrook: report("quillbrook") }) },
  plugins: [
    react(),
    agentSite({
      site: "forty",
      // On your own computer the companies run test AIs, so the proof file to try is one of theirs.
      files: whereItRuns() === "local" ? { "example-proof.json": here("test/example-proof.json") } : {},
    }),
  ],
});
