import { judge } from "./judge.ts";
import { QUESTIONS } from "./questions.ts";
import type { Run } from "./run.ts";

export interface Tally {
  asked: number;
  right: number;
  /** Runs that ended with nothing handed in. They count as wrong. */
  nothing: number;
  /** Runs in which the page refused something the model handed in. */
  refused: number;
  /** For the pasted letters: how often each part was right. */
  letters: { asked: number; kind: number; company: number; reason: number };
}

/** Counts a whole test. The page and the tests of this repository count it the same way, from the file itself. */
export function tallyOf(runs: Run[]): Tally {
  const tally: Tally = { asked: runs.length, right: 0, nothing: 0, refused: 0, letters: { asked: 0, kind: 0, company: 0, reason: 0 } };
  for (const run of runs) {
    const { facts, letter } = verdictOn(run);
    if (facts) tally.right += 1;
    if (!run.choice) tally.nothing += 1;
    if (run.refusals.length) tally.refused += 1;
    if (!letter) continue;
    tally.letters.asked += 1;
    for (const part of ["kind", "company", "reason"] as const) if (letter[part]) tally.letters[part] += 1;
  }
  return tally;
}

export function verdictOn({ question, choice }: Run) {
  const asked = QUESTIONS.find(({ id }) => id === question);
  if (!asked) throw new Error(`There is no question "${question}".`);
  return judge(asked, choice);
}
