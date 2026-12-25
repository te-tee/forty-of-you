import react from "@vitejs/plugin-react";
import { agentSite } from "@forty/agent-site/vite";
import { readFileSync } from "node:fs";
import { defineConfig } from "vite";

const report = (company: string) => JSON.parse(readFileSync(new URL(`../../model/${company}.report.json`, import.meta.url), "utf8"));

export default defineConfig({
  // The page shows what training measured, straight from the reports.
  define: { __MEASURED__: JSON.stringify({ wrenfield: report("wrenfield"), quillbrook: report("quillbrook") }) },
  plugins: [react(), agentSite({ site: "forty" })],
});
