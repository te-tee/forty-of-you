// Lodges the fingerprints of the lender's AIs, and the key it signs letters with, with the three
// witnesses. Commit the result: the repository's history then shows since when they were held.
//
//   QUILLBROOK_SECRET=... npm run lodge   the live lender, with every witness
//   npm run lodge                         the test lender, for this computer only
import { readFileSync, writeFileSync } from "node:fs";
import { origins, root } from "./hosting.mjs";
import { serveSite } from "./serve.mjs";

const live = Boolean(process.env.QUILLBROOK_SECRET);
const server = await serveSite("lender");
const response = await fetch(`${origins.local.lender}/api/lender`);
if (!response.ok) throw new Error(`The lender answered ${response.status}.`);
const { company, letterKey, ais } = await response.json();
server.close();

const files = live
  ? ["library", "courier", "borrowers"].map((witness) => `${root}apps/${witness}/public/seals.json`)
  : [`${root}apps/lender/test-lender/seals.json`];
const lodgedAt = new Date().toISOString().replace(/\.\d+/, "");
for (const file of files) {
  let seals = [];
  try {
    ({ seals } = JSON.parse(readFileSync(file, "utf8")));
  } catch {
    // The first time there is no list yet.
  }
  // A witness never changes or drops what it holds. It only adds.
  const held = new Set(seals.map(({ fingerprint }) => fingerprint));
  const added = ais.filter(({ fingerprint }) => !held.has(fingerprint));
  seals.push(...added.map(({ name, fingerprint }) => ({ company, ai: name, fingerprint, letterKey, lodgedAt })));
  writeFileSync(file, `${JSON.stringify({ version: 1, seals }, null, 2)}\n`);
  console.log(`${file.slice(root.length)}: added ${added.length}, holds ${seals.length}`);
}
