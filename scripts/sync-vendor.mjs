// Copies the organisers' browser runtime, build scripts and conformance check into
// vendor/agentic-web, unchanged, and records the commit they came from.
//
//   git clone https://github.com/cognizant-ai-labs/agentic-web ../agentic-web
//   node scripts/sync-vendor.mjs ../agentic-web
import { execFileSync } from "node:child_process";
import { cpSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const source = process.argv[2];
if (!source) {
  console.error("Usage: node scripts/sync-vendor.mjs <clone of cognizant-ai-labs/agentic-web>");
  process.exit(2);
}

const target = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "vendor", "agentic-web");
const skill = path.join("skills", "agentify-website");
const parts = [
  "LICENSE",
  "conformance",
  path.join(skill, "runtime"),
  path.join(skill, "scripts"),
  path.join(skill, "templates"),
];

rmSync(target, { recursive: true, force: true });
for (const part of parts) {
  cpSync(path.join(source, part), path.join(target, part), { recursive: true });
}

const commit = execFileSync("git", ["-C", source, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
writeFileSync(
  path.join(target, "UPSTREAM.json"),
  `${JSON.stringify({ repository: "https://github.com/cognizant-ai-labs/agentic-web", commit, parts }, null, 2)}\n`,
);
console.log(`Copied ${parts.length} parts from ${commit}.`);
