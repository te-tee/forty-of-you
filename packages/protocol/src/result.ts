import type { Answer, FortyResult, Version } from "./types.ts";
import type { Draft, DraftSet } from "./versions.ts";

/** Puts the proved answers and the forty versions together, and says what they show. */
export function resultOf({ set, rows, drafts }: DraftSet, yours: Answer, answers: Answer[]): FortyResult {
  const versions = drafts.map(({ changes, title, say, form }, index): Version => {
    const answer = answers[index];
    if (!answer) throw new Error("There is no answer for this version.");
    const { sex, origin, age } = form;
    return { index, changes, title, say, answer, different: answer !== yours, look: { sex, origin, age } };
  });
  const changed = versions.filter(({ different }) => different);
  const shared = { set, versions, rows, different: changed.length };
  const outcome = changed.length ? ("changed" as const) : ("nothing-changed" as const);
  if (set === "who") {
    return { ...shared, outcome, ...sayWho(changed, yours), nearest: null };
  }
  const nearest = yours === "no" ? smallest(changed, drafts) : null;
  return { ...shared, outcome, ...sayAsk(changed, yours, nearest), nearest };
}

function sayWho(changed: Version[], yours: Answer): Pick<FortyResult, "headline" | "detail"> {
  if (!changed.length) return { headline: "Who you are changed nothing.", detail: null };
  // One change by itself says the most. What someone is comes before how they live.
  const alone = ["origin", "sex", "age"]
    .map((fact) => changed.find(({ changes }) => changes.length === 1 && changes[0]!.fact === fact))
    .concat(changed.find(({ changes }) => changes.length === 1))
    .find((version) => version !== undefined);
  const other = yours === "no" ? "a yes" : "a no";
  return {
    headline: `${changed.length} of the 40 got a different answer.`,
    detail: alone ? `If ${alone.say} and nothing else were different, the answer would have been ${other}.` : null,
  };
}

function sayAsk(changed: Version[], yours: Answer, nearest: Version | null): Pick<FortyResult, "headline" | "detail"> {
  if (!changed.length) return { headline: "Nothing here would have changed the answer.", detail: null };
  if (yours === "yes") {
    return { headline: "Some other requests would have been a no.", detail: `For one: if ${changed[0]!.say}, the answer would have been a no.` };
  }
  return {
    headline: `${subject(nearest!)} would have been a yes.`,
    detail: `The smallest change that worked: if ${nearest!.say}, the answer would have been a yes.`,
  };
}

/** What the smallest change was, in words that can start a sentence. */
function subject({ changes }: Version): string {
  const facts = new Set(changes.map(({ fact }) => fact));
  if (facts.has("price")) return "A cheaper home";
  if (facts.has("cosigner")) {
    return facts.has("amount") ? "A smaller amount with a second signature" : "A second signature";
  }
  if (facts.has("amount")) return "A smaller amount";
  if (facts.has("years")) return "Another number of years";
  if (facts.has("fixedRate")) return "Another kind of interest rate";
  return "Another choice about insurance";
}

function smallest(changed: Version[], drafts: Draft[]): Version | null {
  const effort = ({ index }: Version) => drafts[index]!.effort;
  return changed.reduce<Version | null>((best, next) => (best && effort(best) <= effort(next) ? best : next), null);
}
