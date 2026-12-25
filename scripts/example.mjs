// Makes the proof file that the page offers to try: Kenya's letter from a company's server, all the answers and
// their proof, checked like any other. Usage: node scripts/example.mjs [address of the server] [witness list] [file]
// Without any, it starts the test server and makes the file that the sites use on your own computer.
import { readFile, writeFile } from "node:fs/promises";
import { SAMPLES } from "../apps/forty/src/applications.ts";
import { applyTo, askCompany } from "../apps/forty/src/check/ask.ts";
import { loadChecker } from "../packages/checker/src/check.ts";
import { companyWithId, draftVersions } from "../packages/protocol/src/index.ts";
import { root } from "./hosting.mjs";
import { startCompany } from "./serve.mjs";

const [address, list = `${root}packages/witness/test-seals.json`, file = `${root}apps/forty/test/example-proof.json`] = process.argv.slice(2);
const origin = address ?? (await startCompany("agency")).origin;
const { company: id, person, form } = SAMPLES[0];
const company = companyWithId(id);
const letter = await applyTo({ name: company.name, origin }, person, form);
const holds = await loadChecker(await readFile(`${root}packages/checker/checker.wasm`));
const { seals } = JSON.parse(await readFile(list, "utf8"));
const report = await askCompany({
  letter,
  sets: draftVersions(company, letter.form, letter.answer),
  parties: { company: { name: company.name, origin }, witnesses: Array.from({ length: 3 }, () => ({ name: "A witness", origin: "" })) },
  checker: { check: async (claim) => ({ holds: holds(claim), ms: 0 }) },
  asker: {
    seals: async (witnesses) => witnesses.map(() => seals),
    prove: async (_company, _letter, question) => {
      const response = await fetch(`${origin}/api/ask`, { method: "POST", body: JSON.stringify(question) });
      return { answer: await response.json(), sentBytes: 0, receivedBytes: 0 };
    },
  },
});
if (report.outcome !== "checked") throw new Error(`The check ended as ${report.outcome}: ${report.headline}`);
await writeFile(file, `${JSON.stringify(report.proofFile)}\n`);
console.log(`${file} holds letter ${letter.id}.`);
process.exit(0);
