import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import { SITES, originsFor, type SiteName } from "./origins.ts";

const repoRoot = fileURLToPath(new URL("../../../", import.meta.url));
const skillDir = path.join(repoRoot, "vendor/agentic-web/skills/agentify-website");

/** Modules the runtime loads by a fixed address, and the source each one is built from. */
const FIXED_MODULES = {
  "site-actions": "src/agent/site-actions.ts",
  "bridge/bridge-actions": "src/agent/bridge-actions.ts",
} as const;

export interface AgentSiteOptions {
  /** Which of the five sites this is. */
  site: SiteName;
  /** Where network.hocon and agent-manifest.json live. Defaults to `<app>/agent`. */
  agentDir?: string;
  /** Overrides for the action modules, for apps that share one implementation. */
  modules?: Partial<Record<keyof typeof FIXED_MODULES, string>>;
  /** Files to publish besides the app's own public folder: the name on the site, and the source. */
  files?: Record<string, string>;
  /** Values for `@name@` tokens in the network and the manifest. */
  tokens?: Record<string, string>;
}

/**
 * Turns a Vite app into an open agentic website.
 *
 * It assembles the public folder in `.site/`: the app's own public files, the organisers'
 * runtime copied unchanged, and the network and manifest with every partner address filled
 * in for the place this build will run. The organisers' own build script then writes and
 * validates the published files, so an invalid network stops the build.
 */
export function agentSite(options: AgentSiteOptions): Plugin {
  let appDir = process.cwd();
  const origins = originsFor();

  const modules = { ...FIXED_MODULES, ...options.modules };
  const fill = (text: string) =>
    text.replaceAll(/@([\w:]+)@/g, (token, name: string) => {
      if (name.startsWith("origin:")) {
        const site = name.slice("origin:".length) as SiteName;
        if (!SITES.includes(site)) throw new Error(`Unknown site in ${token}.`);
        return origins[site];
      }
      const value = options.tokens?.[name];
      if (value === undefined) throw new Error(`No value for ${token}.`);
      return value;
    });

  const assemble = () => {
    const siteDir = path.join(appDir, ".site");
    const agentDir = options.agentDir ?? path.join(appDir, "agent");
    rmSync(siteDir, { recursive: true, force: true });
    mkdirSync(path.join(siteDir, "bridge"), { recursive: true });
    if (existsSync(path.join(appDir, "public"))) {
      cpSync(path.join(appDir, "public"), siteDir, { recursive: true });
    }
    for (const [name, source] of Object.entries(options.files ?? {})) cpSync(source, path.join(siteDir, name));
    cpSync(path.join(skillDir, "runtime"), path.join(siteDir, "runtime"), { recursive: true });

    const manifest = fill(readFileSync(path.join(agentDir, "agent-manifest.json"), "utf8"));
    const network: string = JSON.parse(manifest).networks[0].name;
    const hocon = path.join(siteDir, `${network}.hocon`);
    writeFileSync(hocon, fill(readFileSync(path.join(agentDir, "network.hocon"), "utf8")));
    writeFileSync(path.join(siteDir, "agent-manifest.json"), manifest);
    writeFileSync(path.join(siteDir, "links.json"), '{\n  "version": 1,\n  "networks": {}\n}\n');

    // The build script looks for the bridge module to name it in the bridge's manifest.
    // Vite writes the real one later, so stand in for it while the script runs.
    const bridgeModule = path.join(siteDir, "bridge", "bridge-actions.js");
    const sharesReads = existsSync(path.resolve(appDir, modules["bridge/bridge-actions"]));
    if (sharesReads) writeFileSync(bridgeModule, "export function registerActions() {}\n");
    const report = execFileSync(
      process.execPath,
      [path.join(skillDir, "scripts/build_network.mjs"), hocon, "--manifest", path.join(siteDir, "agent-manifest.json")],
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    );
    if (sharesReads) rmSync(bridgeModule);
    for (const line of report.split("\n")) {
      if (line.startsWith("WARNING")) console.warn(`[${options.site}] ${line}`);
    }
  };

  return {
    name: "forty:agent-site",
    config(config) {
      appDir = path.resolve(config.root ?? process.cwd());
      const port = Number(new URL(originsFor("local")[options.site]).port);
      const input: Record<string, string> = { index: path.join(appDir, "index.html") };
      for (const [name, source] of Object.entries(modules)) {
        const file = path.resolve(appDir, source);
        if (existsSync(file)) input[name] = file;
      }
      return {
        publicDir: ".site",
        define: {
          __SITE__: JSON.stringify(options.site),
          __ORIGINS__: JSON.stringify(origins),
        },
        server: { port, strictPort: true, fs: { allow: [repoRoot] } },
        build: {
          target: "es2022",
          outDir: "dist",
          emptyOutDir: true,
          rollupOptions: {
            input,
            // The runtime calls registerActions(), so the entry modules keep their exports.
            preserveEntrySignatures: "exports-only",
            output: {
              entryFileNames: (chunk) => (chunk.name in modules ? "[name].js" : "assets/[name]-[hash].js"),
            },
          },
        },
      };
    },
    buildStart() {
      assemble();
    },
    configureServer(server) {
      server.middlewares.use((request, _response, next) => {
        const name = request.url?.split("?")[0]?.slice(1).replace(/\.js$/, "");
        if (name && name in modules) {
          const file = path.resolve(appDir, modules[name as keyof typeof modules]);
          request.url = file.startsWith(appDir) ? `/${path.relative(appDir, file)}` : `/@fs${file}`;
        }
        next();
      });
    },
  };
}
