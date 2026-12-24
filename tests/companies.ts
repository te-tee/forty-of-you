import { readFileSync } from "node:fs";
import { companyWithId, draftVersions, encode, resultOf, type Answer, type SetId } from "../packages/protocol/src/index.ts";
import { SAMPLES } from "../apps/forty/src/applications.ts";

interface Model {
  facts: number[][];
  bias: number[];
  output: number[];
  constant: number;
}

// The live companies, for whoever holds their secrets, and otherwise the test AIs.
const aisIn = (secret: string) =>
  (JSON.parse(Buffer.from(secret.trim(), "base64url").toString()) as { ais: { id: string; model: Model }[] }).ais;
const AIS: Record<string, { id: string; model: Model }[]> = {
  quillbrook: aisIn(process.env.QUILLBROOK_SECRET ?? readFileSync("apps/lender/test/secret.txt", "utf8")),
  wrenfield: aisIn(process.env.WRENFIELD_SECRET ?? readFileSync("apps/agency/test/secret.txt", "utf8")),
};

/** The companies' own arithmetic, from proof/circuit/src/model.rs. */
function answer({ facts, bias, output, constant }: Model, row: number[]): Answer {
  let score = constant * 65_536;
  for (const [unit, weight] of output.entries()) {
    const sum = row.reduce((total, fact, index) => total + fact * facts[index]![unit]!, bias[unit]! * 256);
    score += weight * Math.max(sum, 0);
  }
  return score >= 0 ? "yes" : "no";
}

/** What a sample letter ends in: the answer, and both sets of forty. */
export function ending(id: string) {
  const sample = SAMPLES.find((candidate) => candidate.id === id)!;
  const company = companyWithId(sample.company);
  const ais = AIS[sample.company]!;
  const { model } = ais.find((candidate) => candidate.id === sample.ai) ?? ais.at(-1)!;
  const yours = answer(model, encode(company, sample.form));
  const sets = draftVersions(company, sample.form, yours);
  const result = (set: SetId) => resultOf(company, sets[set], yours, sets[set].drafts.map(({ row }) => answer(model, row)));
  return { yours, who: result("who"), ask: result("ask") };
}
