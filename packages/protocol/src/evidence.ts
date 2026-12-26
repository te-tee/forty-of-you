import { companyCalled } from "./companies.ts";
import { signedBy } from "./letter.ts";
import { encode } from "./recipe.ts";
import type { Seal } from "./seals.ts";
import type { Letter } from "./types.ts";

/** What one witness holds about one company. */
export interface Held {
  /** The witness. */
  name: string;
  seals: Seal[];
}

/** With fewer witnesses than this, a company could be vouching for itself. */
export const ENOUGH_WITNESSES = 2;

/** The key, among those the witnesses hold for this company, that signed exactly this letter. */
export async function keyThatSigned(held: Held[], { signed }: Letter): Promise<string | undefined> {
  const keys = [...new Set(held.flatMap(({ seals }) => seals.map(({ letterKey }) => letterKey)))];
  const signatures = await Promise.all(keys.map((key) => signedBy(key, signed)));
  return keys[signatures.indexOf(true)];
}

export type Sealed =
  | { problem: null; since: string; names: string[] }
  | { problem: "not-held"; without: string }
  | { problem: "too-late" };

/** Whether every witness holds the letter's fingerprint, beside the key that signed it, from before the letter. */
export function sealedBefore(held: Held[], letter: Letter, key: string): Sealed {
  const matching = held.map(({ name, seals }) => ({
    name,
    seal: seals.find(({ fingerprint, letterKey }) => fingerprint === letter.fingerprint && letterKey === key),
  }));
  const without = matching.find(({ seal }) => !seal);
  if (without) return { problem: "not-held", without: without.name };
  // Later than all of them must be the letter, so the newest counts.
  const since = matching.map(({ seal }) => seal!.lodgedAt).reduce((late, at) => (Date.parse(at) > Date.parse(late) ? at : late));
  if (Date.parse(since) > Date.parse(letter.decidedAt)) return { problem: "too-late" };
  return { problem: null, since, names: matching.map(({ name }) => name) };
}

/** The form as the AI should have read it, or null when the company's numbers are not that. */
export function rowRead(letter: Letter): number[] | null {
  const own = encode(companyCalled(letter.company), letter.form);
  return own.length === letter.row.length && own.every((fact, index) => fact === letter.row[index]) ? own : null;
}

/** The answers as the AI gave them, the letter's own first, or null when they are not written that way. */
export function answersIn(answers: string): boolean[] | null {
  return /^[01]{81}$/.test(answers) ? [...answers].map((answer) => answer === "1") : null;
}
