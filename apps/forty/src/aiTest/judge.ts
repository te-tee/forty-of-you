import { quoted } from "../reading/quote.ts";
import type { AboutId } from "../rights.ts";
import type { Question } from "./questions.ts";

/** What a model handed in for one question, as a file keeps it. */
export interface Choice {
  picks: { fact: string; quote: string; why: string; instead?: string }[];
  /** The values of what they would ask for instead. */
  wish?: Record<string, unknown>;
  left?: { quote: string; why: string }[];
  about?: AboutId;
  company?: string | null;
  reason?: string | null;
}

export interface Verdict {
  /** The right facts, and none that their words do not point to. */
  facts: boolean;
  /** For a pasted letter. */
  letter?: { kind: boolean; company: boolean; reason: boolean };
}

/** Holds what a model chose against the answer that was written down first. Plain code, and the same for every model. */
export function judge(question: Question, choice: Choice | null): Verdict {
  const { needs, fine = [], values = {}, letter } = question;
  const chosen = choice?.picks.map(({ fact }) => fact) ?? [];
  const allowed = [...needs.flat(), ...fine];
  const fits = ([fact, [least, most]]: [string, [number, number]]) => {
    const value = Number(choice?.wish?.[fact]);
    return value >= least && value <= most;
  };
  const facts =
    choice !== null &&
    needs.every((group) => group.some((fact) => chosen.includes(fact))) &&
    chosen.every((fact) => allowed.includes(fact)) &&
    Object.entries(values).every(fits);
  if (!letter) return { facts };
  const holds = (found: string | null | undefined, wanted: string) => Boolean(found && quoted(found, wanted));
  return {
    facts,
    letter: { kind: choice?.about === letter.kind, company: holds(choice?.company, letter.company), reason: holds(choice?.reason, letter.reason) },
  };
}
