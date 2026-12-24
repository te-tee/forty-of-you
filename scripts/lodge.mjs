// Lodges the fingerprints of a company's AIs, and the key it signs letters with, with the three
// witnesses. Commit the result: the repository's history then shows since when they were held.
//
//   WRENFIELD_SECRET=... npm run lodge -- agency   the live company, with every witness
//   npm run lodge -- agency                        its test AI, for this computer only
import { readFileSync, writeFileSync } from "node:fs";
import { companies, origins, root } from "./hosting.mjs";
import { serveSite } from "./serve.mjs";

const site = process.argv[2];
if (!companies[site]) throw new Error(`Name the company's site: ${Object.keys(companies).join(" or ")}.`);
const live = Boolean(process.env[companies[site].variable]);
const server = await serveSite(site);
const response = await fetch(`${origins.local[site]}/api/ask`);
if (!response.ok) throw new Error(`The company answered ${response.status}.`);
const { company, letterKey, ais } = await response.json();
server.close();

const files = live
  ? ["library", "courier", "borrowers"].map((witness) => `${root}apps/${witness}/public/seals.json`)
  : [`${root}packages/witness/test-seals.json`];
const lodgedAt = new Date().toISOString().replace(/\.\d+/, "");
for (const file of files) {
  const { seals } = JSON.parse(readFileSync(file, "utf8"));
  // A witness never changes or drops what it holds. It only adds.
  const held = new Set(seals.map(({ fingerprint }) => fingerprint));
  const added = ais.filter(({ fingerprint }) => !held.has(fingerprint));
  seals.push(...added.map(({ name, fingerprint }) => ({ company, ai: name, fingerprint, letterKey, lodgedAt })));
  writeFileSync(file, `${JSON.stringify({ version: 1, seals }, null, 2)}\n`);
  console.log(`${file.slice(root.length)}: added ${added.length}, holds ${seals.length}`);
}
