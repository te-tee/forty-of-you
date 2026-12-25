// Runs the organisers' full Stage 1 check, page and all, on every site. Then their partner
// check, on every site the guide's published network calls.
//
//   npm run conformance             the built sites, served on this computer
//   npm run conformance -- --live   the public addresses in origins.json
//   npm run conformance -- --real   also make the one real model request (see the
//                                   CONFORMANCE_..._API_KEY variables in its README)
//
// It needs Chrome 120 or newer. Set CHROME to its path when it is not in the usual place.
import { spawn } from "node:child_process";
import { origins, root, sites } from "./hosting.mjs";
import { serveSite } from "./serve.mjs";

const live = process.argv.includes("--live");
const verbose = process.argv.includes("--verbose");
const servers = live ? [] : await Promise.all(sites.map(serveSite));

const at = origins[live ? "live" : "local"];

function run(script, args) {
  return new Promise((resolve) => {
    let output = "";
    const child = spawn(process.execPath, [`${root}vendor/agentic-web/${script}`, ...args], { stdio: ["ignore", "pipe", "pipe"] });
    for (const stream of [child.stdout, child.stderr]) stream.on("data", (chunk) => (output += chunk));
    child.on("exit", (code) => resolve({ code, output }));
  });
}

async function check(site) {
  const url = `${at[site]}/`;
  const args = [url];
  if (!live) args.push("--local-site");
  if (!process.argv.includes("--real")) args.push("--scripted-only");
  return { site, url, ...(await run("conformance/check_site.mjs", args)) };
}

/** The other sites' networks that the guide on Forty of You can call, as its own site publishes them. */
async function partners() {
  const manifest = await (await fetch(`${at.forty}/agent-manifest.json`)).json();
  const network = await (await fetch(new URL(manifest.networks[0].hocon, `${at.forty}/`))).json();
  const tools = network.tools.flatMap(({ tools = [] }) => tools);
  return [...new Set(tools.filter((tool) => /^https?:/.test(tool)))];
}

const results = await Promise.all(sites.map(check));
for (const { site, url, code, output } of results) {
  const lines = output.trim().split("\n");
  console.log(`${code === 0 ? "PASS" : "FAIL"}  ${site.padEnd(10)} ${url}  ${lines.at(-1)}`);
  if (code !== 0 || verbose) console.log(output);
  else for (const line of lines.filter((text) => /^(WARN|REVIEW|P\\w+ +P\\d)/.test(text))) console.log(`      ${line}`);
}
for (const url of await partners()) {
  const { code, output } = await run("skills/agentify-website/scripts/check_partner.mjs", [url, "--origin", at.forty]);
  results.push({ code });
  console.log(`${code === 0 ? "PASS" : "FAIL"}  partner    ${url}`);
  if (code !== 0 || verbose) console.log(output);
}
for (const server of servers) server.close();
process.exitCode = results.every(({ code }) => code === 0) ? 0 : 1;
