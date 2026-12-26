import type { Form } from "@forty/protocol";
import { AGE, KIDS, MARRIED, NOBODY_ASKS, noteWishes, ORIGIN, plain, pointedTo, SEX, type ReadWorry, type Words } from "./words.ts";

const NAME = /\b((my |a |the )?((first|last|family) )?names?|named|called(?! back)|accent)\b/;

/** What a worry about a job application points to. People read sex and origin from a first name. */
const FACTS: Words = [
  [NAME, ["name"]],
  [ORIGIN, ["name"]],
  [SEX, ["name"]],
  [/\b(where i live|city|town|address|boston|chicago)\b/, ["city"]],
  [/\b(military|army|navy|veteran|service)\b/, ["military"]],
];

const NOT_ASKED: Words = [
  ...NOBODY_ASKS,
  [/\b(surname|(last|family) name)\b/, ["a last name"]],
  [AGE, ["age"]],
  [KIDS, ["children"]],
  [MARRIED, ["marriage"]],
  [ORIGIN, ["origin"]],
  [SEX, ["sex"]],
  [/\b(photo|picture|headshot)\b/, ["a photo"]],
  [/\b(typos?|spelling|grammar)\b/, ["spelling"]],
  [/\b(salary|pay|wages?)\b/, ["pay"]],
  [/\binterview\b/, ["an interview"]],
];

const JOBS: [RegExp, string][] = [
  [/\bsecretary\b/, "secretary"],
  [/\bsupervisor\b/, "supervisor"],
  [/\bmanager\b/, "manager"],
  [/\b(shop|store|retail)\b/, "retail-sales"],
  [/\bsales\b/, "sales-rep"],
  [/\b(clerk|clerical|office job)\b/, "clerical"],
];

/** Words for something an application can show, and the question they answer. */
const SHOWN: [RegExp, string][] = [
  [/\b(degree|college|uni|university|school|education|diploma)\b/, "college"],
  [/\b(awards?|honou?rs?|prizes?)\b/, "honors"],
  [/\b(skills?|languages?|certificates?|licen[cs]e)\b(?<!computer skills?)/, "special"],
  [/\bcomputers?\b/, "computer"],
  [/\bvolunteer\w*\b/, "volunteer"],
  [/\be-?mail\b/, "email"],
  [/\b(worked|job) while (i was )?(studying|at (school|college))\b/, "studyJob"],
];

const GAP = /\b(gaps?|career break|parental leave|maternity|out of work|unemployed)\b/;

export function readJobWorry(text: string, now: Form): ReadWorry {
  const words = plain(text);
  const because: Record<string, string> = {};
  const wish = readWish(words, now);
  noteWishes(words, wish, SAID, because);
  return { facts: pointedTo(words, FACTS, because), wish, notOnTheForm: pointedTo(words, NOT_ASKED, because), leftAsItIs: [], because };
}

/** Where each wish stands in the words. */
const SAID: Record<string, RegExp> = {
  experience: /(\d{1,2} (more )?years?( of (work )?experience)?|(\w+ )?(in)?experienced?)\b/,
  gap: GAP,
  job: new RegExp(JOBS.map(([pattern]) => pattern.source).join("|")),
  ...Object.fromEntries(SHOWN.map(([pattern, question]) => [question, pattern])),
};

function readWish(words: string, now: Form): Form {
  const wish: Form = {};
  const years = /\b(\d{1,2}) (more )?years?\b(?! old)/.exec(words);
  if (years && Number(years[1]) <= 44) wish.experience = Number(years[1]);
  else if (/\b(in)?experienced?\b/.test(words)) wish.experience = Math.min(44, Math.max(10, 2 * Number(now.experience ?? 0)));
  // Whoever names the gap wonders about not having it.
  if (GAP.test(words)) wish.gap = false;
  const job = JOBS.find(([pattern]) => pattern.test(words));
  if (job) wish.job = job[1];
  const without = /\b(no|not|without|never|left out|leave out|didn't)\b/.test(words);
  // Someone who names a line wonders about it being the other way round.
  for (const [pattern, question] of SHOWN) {
    const shown = now[question];
    if (pattern.test(words)) wish[question] = typeof shown === "boolean" ? !shown : !without;
  }
  return wish;
}
