import react from "@vitejs/plugin-react";
import { agentSite } from "@forty/agent-site/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), agentSite({ site: "lender" })],
});
