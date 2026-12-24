import { readFileSync } from "node:fs";
import { draftVersions, encode, resultOf, type Answer, type SetId } from "../packages/protocol/src/index.ts";
import { SAMPLES } from "../apps/forty/src/samples.ts";

interface Model {
  facts: number[][];
  bias: number[];
  output: number[];
  constant: number;
}

// The live lender, for whoever holds its secret, and otherwise the test lender.
const secret = process.env.QUILLBROOK_SECRET ?? readFileSync("apps/lender/test-lender/secret.txt", "utf8");
const { ais } = JSON.parse(Buffer.from(secret.trim(), "base64url").toString()) as { ais: { id: string; model: Model }[] };

/** The lender's own arithmetic, from proof/circuit/src/model.rs. */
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
  const { ai, form } = SAMPLES.find((sample) => sample.id === id)!;
  const { model } = ais.find((candidate) => candidate.id === ai)!;
  const yours = answer(model, encode(form));
  const sets = draftVersions(form, yours);
  const result = (set: SetId) => resultOf(sets[set], yours, sets[set].drafts.map(({ row }) => answer(model, row)));
  return { yours, who: result("who"), ask: result("ask") };
}
