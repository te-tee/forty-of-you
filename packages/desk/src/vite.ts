import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { agentSite } from "@forty/agent-site/vite";
import type { SiteName } from "@forty/agent-site/hosts";
import { defineConfig, type UserConfig } from "vite";

/** What a company says about itself, on its page and to agents. */
export interface Desk {
  site: string;
  /** The id of its public file. */
  company: string;
  name: string;
  /** What people call it. */
  short: string;
  kind: string;
  /** The headline of its page. */
  title: string;
  network: string;
  color: string;
  invented: string;
  ai: string;
  reads: string;
  hidden: string;
  checking: string;
  /** What its agent must say it cannot do. */
  cannot: string;
  /** Which parts of the form each of its AIs reads. The one it uses now comes first. */
  ais: { name: string; reads: string[] }[];
  readsLead: string;
  /** What happened when each AI was asked again with one thing changed. */
  again: {
    title: string;
    lead: string;
    /** How many people one paper figure stands for. */
    each: number;
    /** Where the training report has the figures of each AI: its part, who was refused, and how many got a yes. */
    report: Record<string, string[]>;
  };
}

const here = (file: string) => fileURLToPath(new URL(file, import.meta.url));

/** The Vite setup for one company. Every company's site runs the same code with its own words. */
export function companySite(desk: Desk): UserConfig {
  const report = JSON.parse(readFileSync(here(`../../../model/${desk.company}.report.json`), "utf8"));
  const { site, name, short, kind, network, color, cannot } = desk;
  return defineConfig({
    define: { __DESK__: JSON.stringify(desk), __REPORT__: JSON.stringify(report) },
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
