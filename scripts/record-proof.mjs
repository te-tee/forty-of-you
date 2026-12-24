// Records one real question and proof from Quillbrook's test AI, for packages/checker/src/check.test.ts.
// Run it after changing the circuit: `npm run companies && node scripts/record-proof.mjs`.
import { readFileSync, writeFileSync } from "node:fs";
import { origins, root } from "./hosting.mjs";
import { serveSite } from "./serve.mjs";

const examples = JSON.parse(readFileSync(`${root}packages/protocol/src/recipe.examples.json`, "utf8")).quillbrook.slice(0, 81);
const server = await serveSite("lender");
const ask = async (question) => {
  const response = await fetch(`${origins.local.lender}/api/ask`, { method: "POST", body: JSON.stringify(question) });
  if (!response.ok) throw new Error(await response.text());
  return response.json();
};
const { letter } = await ask({ ask: "decide", person: "Test Person", form: examples[0][0] });
const versions = examples.slice(1).map(([, row]) => row);
const { answers, proof, proveMs } = await ask({ ask: "prove", letter, versions });
const { fingerprint, row } = JSON.parse(letter.payload);
const recorded = { fingerprint, rows: [row, ...versions], answers, proof };
writeFileSync(`${root}packages/checker/src/recorded-proof.json`, `${JSON.stringify(recorded)}\n`);
console.log(`Recorded a proof of ${answers.length} answers, made in ${proveMs} ms.`);
server.close();
