// Runs the organisers' full Stage 1 check, page and all, on every site.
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

function check(site) {
  const url = `${origins[live ? "live" : "local"][site]}/`;
  const args = [`${root}vendor/agentic-web/conformance/check_site.mjs`, url];
  if (!live) args.push("--local-site");
  if (!process.argv.includes("--real")) args.push("--scripted-only");
  return new Promise((resolve) => {
    let output = "";
    const child = spawn(process.execPath, args, { stdio: ["ignore", "pipe", "pipe"] });
    for (const stream of [child.stdout, child.stderr]) stream.on("data", (chunk) => (output += chunk));
    child.on("exit", (code) => resolve({ site, url, code, output }));
  });
}

const results = await Promise.all(sites.map(check));
for (const { site, url, code, output } of results) {
  const lines = output.trim().split("\n");
  console.log(`${code === 0 ? "PASS" : "FAIL"}  ${site.padEnd(10)} ${url}  ${lines.at(-1)}`);
  if (code !== 0 || verbose) console.log(output);
  else for (const line of lines.filter((text) => /^(WARN|REVIEW|P\\w+ +P\\d)/.test(text))) console.log(`      ${line}`);
}
for (const server of servers) server.close();
process.exitCode = results.every(({ code }) => code === 0) ? 0 : 1;
