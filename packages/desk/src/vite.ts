import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { agentSite } from "@forty/agent-site/vite";
import type { SiteName } from "@forty/agent-site/hosts";
import { defineConfig, type UserConfig } from "vite";

/** What a company says about itself, on its page and to agents. */
export interface Desk {
  site: string;
  name: string;
  /** What people call it. */
  short: string;
  kind: string;
  network: string;
  color: string;
  invented: string;
  ai: string;
  reads: string;
  hidden: string;
  checking: string;
  /** What its agent must say it cannot do. */
  cannot: string;
}

const here = (file: string) => fileURLToPath(new URL(file, import.meta.url));

/** The Vite setup for one company. Every company's site runs the same code with its own words. */
export function companySite(desk: Desk): UserConfig {
  const { site, name, short, kind, network, color, cannot } = desk;
  return defineConfig({
    define: { __DESK__: JSON.stringify(desk) },
    plugins: [
      react(),
      agentSite({
        site: site as SiteName,
        agentDir: here("../agent"),
        modules: {
          "site-actions": here("./site-actions.ts"),
          "bridge/bridge-actions": here("./bridge-actions.ts"),
        },
        tokens: { name, short, kind: kind.toLowerCase(), network, color, cannot },
      }),
    ],
  });
}
