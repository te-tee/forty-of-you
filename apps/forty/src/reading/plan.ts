import { askFields, fieldOf, inWords, MOST_WORRIES, whoFields, type Company, type Field, type Form } from "@forty/protocol";
import { answersTo, readAnswers } from "../answers.ts";
import { WONDERS } from "../requestLetter.ts";
import { ABOUTS, type AboutId } from "../rights.ts";
import { quoted } from "./quote.ts";
import type { Left, Pick, RequestPlan, Task, TestPlan } from "./task.ts";

/**
 * An agent decides what to test. The page's own code decides whether that counts: every fact has to be on the form,
 * every quote has to stand in the visitor's own words, and nobody is judged. What does not hold goes back to the agent
 * with the reason, so that it can try again.
 */
export class Refusal extends Error {}

/** What an agent hands in, before anyone has looked at it. */
export interface SaidTest {
  fact: string;
  words: string;
  why: string;
  value?: string;
}
export interface SaidLeft {
  words: string;
  why: string;
}

const LONGEST_WHY = 220;
/** The check cannot show any of this, so no agent may say it here. */
const VERDICT = /\b(un)?fair(ly|ness)?\b|discriminat|\bracis[mt]|\bsexis[mt]|\bageis[mt]|\billegal|\bunlawful|\bbiased?\b/i;

function because(task: Task, { words, why }: SaidLeft, fact: string): Left {
  const quote = quoted(task.words, words);
  if (!quote) throw new Refusal(`"${words}" is not in what they wrote. For ${fact}, copy a few of their own words exactly.`);
  const said = why.trim().replace(/\s+/g, " ");
  if (!said) throw new Refusal(`Say in one short sentence why ${fact} is worth testing.`);
  if (VERDICT.test(said)) throw new Refusal(`For ${fact}, say only what the words point to. Do not judge the company or its answer.`);
  return { quote, why: said.length > LONGEST_WHY ? `${said.slice(0, LONGEST_WHY).replace(/\s+\S*$/, "")}…` : said };
}

/** What cannot be tested is only for reading, so a line of it that does not hold is left away. */
function leftOver(task: Task, left: SaidLeft[]): Left[] {
  return left.flatMap((one) => {
    try {
      return [because(task, one, "this")];
    } catch {
      return [];
    }
  });
}

/** Small models often write the name of a fact where its id belongs. Both are clear. */
function idOf(fields: { id: string; names: string[] }[], said: string): string | undefined {
  const plain = said.trim().toLowerCase();
  return (fields.find(({ id }) => id.toLowerCase() === plain) ?? fields.find(({ names }) => names.some((name) => name.toLowerCase() === plain)))?.id;
}
const named = ({ id, label, short }: Field) => ({ id, names: [label, short] });

export function readTests(task: Task, tests: SaidTest[], left: SaidLeft[]): TestPlan {
  const { company, form } = task.worry!;
  const who = whoFields(company);
  const ask = askFields(company).filter(({ id }) => !who.some((field) => field.id === id));
  const known = [...who, ...ask].map(named);
  const facts: string[] = [];
  let wish: Form = {};
  const picks: Pick[] = [];
  for (const test of tests) {
    const id = idOf(known, test.fact);
    if (!id) throw new Refusal(`"${test.fact}" cannot be changed on this form. Choose from: ${known.map((field) => field.id).join(", ")}.`);
    if (picks.some(({ fact }) => fact === id)) continue;
    const field = fieldOf(company, id);
    const reason = because(task, test, id);
    if (who.includes(field)) facts.push(id);
    else wish = { ...wish, ...wanted(company, form, field, test.value) };
    picks.push({ fact: id, label: field.label, ...reason, ...(!who.includes(field) && { instead: inWords(field, wish[id]) }) });
  }
  const most = Math.max(facts.length, Object.keys(wish).length);
  if (most > MOST_WORRIES) throw new Refusal(`That is ${most} at once. Choose the ${MOST_WORRIES} that their words point to most clearly.`);
  return { worry: { facts, wish }, picks, left: leftOver(task, left) };
}

function wanted(company: Company, form: Form, field: Field, value: string | undefined): Form {
  const now = form[field.id];
  // A yes or no has only one other side.
  if (field.kind === "yes-no" && !value?.trim()) return { [field.id]: !now };
  if (!value?.trim()) throw new Refusal(`Give a value for ${field.id}: ${answersTo(field)}. It is ${inWords(field, now)} now.`);
  const { form: wish, problems } = readAnswers(company, [{ question: field.id, value }]);
  if (problems.length) throw new Refusal(problems.join(" "));
  if (wish[field.id] === now) throw new Refusal(`${field.label} is ${inWords(field, now)} already, so that would change nothing. Give another value, or leave ${field.id} out.`);
  return wish;
}

export function readRequest(task: Task, said: { about: string; company?: string; reason?: string; tests: SaidTest[] }): RequestPlan {
  const about = idOf(Object.entries(ABOUTS).map(([id, name]) => ({ id, names: [name] })), said.about) as AboutId | undefined;
  if (!about) throw new Refusal(`"${said.about}" is none of these: ${Object.keys(ABOUTS).join(", ")}.`);
  const exactly = (words: string | undefined, what: string) => {
    if (!words?.trim()) return null;
    const found = quoted(task.words, words);
    if (!found) throw new Refusal(`"${words}" is not in what they wrote. Copy ${what} exactly, or leave it empty.`);
    return found;
  };
  const known = WONDERS.map((id) => ({ id, names: [`my ${id}`] }));
  const picks: Pick[] = [];
  for (const test of said.tests) {
    const id = idOf(known, test.fact);
    if (!id) throw new Refusal(`"${test.fact}" is none of these: ${WONDERS.join(", ")}.`);
    if (!picks.some(({ fact }) => fact === id)) picks.push({ fact: id, label: id, ...because(task, test, id) });
  }
  return { about, company: exactly(said.company, "the company's name"), reason: exactly(said.reason, "the reason"), picks };
}
