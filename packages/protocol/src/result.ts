import type { Answer, FortyResult, Version } from "./types.ts";
import { inWords, SHORT, type Draft, type DraftSet, type WhoFact } from "./versions.ts";

/** Puts the proved answers and the forty versions together, and says what they show. */
export function resultOf({ set, rows, drafts, worry }: DraftSet, yours: Answer, answers: Answer[]): FortyResult {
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
    return { ...shared, outcome, ...sayWho(changed, yours), worry: answerWho(versions, worry.facts, yours), nearest: null };
  }
  const nearest = yours === "no" ? smallest(changed, drafts) : null;
  return { ...shared, outcome, ...sayAsk(changed, yours, nearest), worry: answerAsk(versions, drafts), nearest };
}

function answerWho(versions: Version[], facts: WhoFact[], yours: Answer): string | null {
  if (!facts.length) return null;
  const about = versions.filter(({ changes }) => changes.some(({ fact }) => (facts as string[]).includes(fact)));
  const different = about.filter((version) => version.different).length;
  const changed = `with a different ${inWords(facts.map((fact) => SHORT[fact]), "or")}`;
  if (!different) return `All ${about.length} versions ${changed} got the same answer as you.`;
  return `${different} of the ${about.length} versions ${changed} got a ${yours === "no" ? "yes" : "no"}.`;
}

function answerAsk(versions: Version[], drafts: Draft[]): string | null {
  const wished = versions[drafts.findIndex((draft) => draft.wished)];
  if (!wished) return null;
  return `If ${wished.say}, the answer would ${wished.different ? "have been" : "still have been"} a ${wished.answer}.`;
}

/** The version that says the most: one change by itself was enough. What someone is comes before how they live. */
export function mostTelling(versions: Version[]): Version | undefined {
  const alone = versions.filter(({ different, changes }) => different && changes.length === 1);
  const about = (fact: string) => alone.find(({ changes }) => changes[0]!.fact === fact);
  return about("origin") ?? about("sex") ?? about("age") ?? alone[0];
}

function sayWho(changed: Version[], yours: Answer): Pick<FortyResult, "headline" | "detail"> {
  if (!changed.length) return { headline: "Who you are changed nothing.", detail: null };
  const alone = mostTelling(changed);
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
