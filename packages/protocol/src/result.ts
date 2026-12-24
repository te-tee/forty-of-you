import { fieldOf, lookOf, type Company } from "./company.ts";
import type { Answer, FortyResult, Version } from "./types.ts";
import { listed, type Draft, type DraftSet } from "./versions.ts";

/** Puts the proved answers and the forty versions together, and says what they show. */
export function resultOf(company: Company, drafted: DraftSet, yours: Answer, answers: Answer[]): FortyResult {
  const { set, rows, drafts, worry } = drafted;
  const versions = drafts.map(({ changes, title, say, form }, index): Version => {
    const answer = answers[index];
    if (!answer) throw new Error("There is no answer for this version.");
    return { index, changes, title, say, answer, different: answer !== yours, look: lookOf(company, form) };
  });
  const changed = versions.filter(({ different }) => different);
  const shared = { set, versions, rows, different: changed.length };
  const outcome = changed.length ? ("changed" as const) : ("nothing-changed" as const);
  if (set === "who") {
    const words = sayWho(company, changed, yours, worry.facts.length > 0);
    return { ...shared, outcome, ...words, worry: answerWho(company, versions, worry.facts, yours), nearest: null };
  }
  const nearest = yours === "no" ? smallest(changed, drafts) : null;
  const words = sayAsk(company, changed, nearest);
  // When their own wish is the smallest change that worked, the answer to it has said so already.
  if (nearest && drafts[nearest.index]!.wished) words.detail = "No smaller change here would have been enough.";
  return { ...shared, outcome, ...words, worry: answerAsk(versions, drafts), nearest };
}

function answerWho(company: Company, versions: Version[], facts: string[], yours: Answer): string | null {
  if (!facts.length) return null;
  const about = versions.filter(({ changes }) => changes.some(({ fact }) => facts.includes(fact)));
  const different = about.filter((version) => version.different).length;
  const changed = `with a different ${listed(facts.map((fact) => fieldOf(company, fact).short), "or")}`;
  if (!different) return `All ${about.length} versions ${changed} got the same answer as you.`;
  return `${different} of the ${about.length} versions ${changed} got a ${yours === "no" ? "yes" : "no"}.`;
}

function answerAsk(versions: Version[], drafts: Draft[]): string | null {
  const wished = versions[drafts.findIndex((draft) => draft.wished)];
  if (!wished) return null;
  return `If ${wished.say}, the answer would ${wished.different ? "have been" : "still have been"} a ${wished.answer}.`;
}

/** The version that says the most: one change by itself was enough. What someone is comes before how they live. */
export function mostTelling(company: Company, versions: Version[]): Version | null {
  const rank = ({ changes: [change] }: Version) => {
    const field = fieldOf(company, change!.fact);
    if (field.kind === "number") return field.look ? 1 : 0;
    if (field.kind === "choice" && field.options.some(({ look }) => look?.origin)) return 3;
    return field.group === "who" ? 2 : 0;
  };
  return versions
    .filter(({ different, changes }) => different && changes.length === 1)
    .reduce<Version | null>((best, next) => (best && rank(best) >= rank(next) ? best : next), null);
}

function sayWho(company: Company, changed: Version[], yours: Answer, worried: boolean): Pick<FortyResult, "headline" | "detail"> {
  if (!changed.length) return { headline: "Who you are changed nothing.", detail: null };
  const count = `${changed.length} of the 40 got a different answer.`;
  const alone = mostTelling(company, changed);
  if (!alone) return { headline: count, detail: null };
  // A worry has a count of its own, and two counts side by side read like a mistake.
  const nothingElse = "Nothing else was changed in that one.";
  return {
    headline: `If ${alone.say}, it would have been a ${yours === "no" ? "yes" : "no"}.`,
    detail: worried ? nothingElse : `${nothingElse} In all, ${count}`,
  };
}

function sayAsk(company: Company, changed: Version[], nearest: Version | null): Pick<FortyResult, "headline" | "detail"> {
  if (!changed.length) return { headline: "Nothing here would have changed the answer.", detail: null };
  if (!nearest) {
    return {
      headline: "Some other requests would have been a no.",
      detail: `For one: if ${changed[0]!.say}, the answer would have been a no.`,
    };
  }
  // A dearer or cheaper home moves the loan along, so what was chosen comes first.
  const fields = nearest.changes.map(({ fact }) => fieldOf(company, fact));
  const moved = new Set(fields.map((field) => (field.kind === "number" ? field.other?.moves : undefined)));
  const parts = fields.filter(({ id }) => !moved.has(id)).map((field) => field.change ?? `Another ${field.short}`);
  const subject = listed(parts.map((part, index) => (index ? part[0]!.toLowerCase() + part.slice(1) : part)));
  return {
    headline: `${subject} would have been a yes.`,
    detail: `The smallest change that worked: if ${nearest.say}, the answer would have been a yes.`,
  };
}

function smallest(changed: Version[], drafts: Draft[]): Version | null {
  const effort = ({ index }: Version) => drafts[index]!.effort;
  return changed.reduce<Version | null>((best, next) => (best && effort(best) <= effort(next) ? best : next), null);
}
