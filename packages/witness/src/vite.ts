import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { agentSite } from "@forty/agent-site/vite";
import { whereItRuns, type SiteName } from "@forty/agent-site/hosts";
import { defineConfig, type UserConfig } from "vite";

export interface Witness {
  site: string;
  name: string;
  network: string;
  kind: string;
  color: string;
  /** Its page in its own words: the headline, what it does, the name of its list, and the words before a date. */
  title: string;
  lead: string;
  held: string;
  note: string;
}

const here = (file: string) => fileURLToPath(new URL(file, import.meta.url));

/** The Vite setup for one witness. All three run the same code with their own name and seals. */
export function witnessSite(witness: Witness): UserConfig {
  return defineConfig({
    define: { __WITNESS__: JSON.stringify(witness) },
    plugins: [
      react(),
      agentSite({
        site: witness.site as SiteName,
        agentDir: here("../agent"),
        modules: {
          "site-actions": here("./site-actions.ts"),
          "bridge/bridge-actions": here("./bridge-actions.ts"),
        },
        // On this computer the companies run their test AIs, so the witnesses hold those fingerprints.
        files: whereItRuns() === "local" ? { "seals.json": here("../test-seals.json") } : {},
        tokens: { name: witness.name, network: witness.network, color: witness.color },
      }),
    ],
  });
}
