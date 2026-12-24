import type { Form } from "@forty/protocol";
import { AGE, KIDS, MARRIED, NOBODY_ASKS, ORIGIN, plain, pointedTo, SEX, type ReadWorry, type Words } from "./words.ts";

const NAME = /\b(names?|accent)\b/;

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
  [/\b(degree|college|university|diploma)\b/, "college"],
  [/\b(award|honou?rs?|prize)\b/, "honors"],
  [/\b(skills?|languages?|certificates?|licen[cs]e)\b(?<!computer skills?)/, "special"],
  [/\bcomputers?\b/, "computer"],
  [/\bvolunteer\w*\b/, "volunteer"],
  [/\be-?mail\b/, "email"],
  [/\b(worked|job) while (i was )?(studying|at (school|college))\b/, "studyJob"],
];

export function readJobWorry(text: string): ReadWorry {
  const words = plain(text);
  return { facts: pointedTo(words, FACTS), wish: readWish(words), notOnTheForm: pointedTo(words, NOT_ASKED) };
}

function readWish(words: string): Form {
  const wish: Form = {};
  const years = /\b(\d{1,2}) (more )?years?\b(?! old)/.exec(words);
  if (years && Number(years[1]) <= 44) wish.experience = Number(years[1]);
  // Whoever names the gap wonders about not having it.
  if (/\b(gaps?|career break|parental leave|maternity|out of work|unemployed)\b/.test(words)) wish.gap = false;
  const job = JOBS.find(([pattern]) => pattern.test(words));
  if (job) wish.job = job[1];
  const without = /\b(no|not|without|never|left out|leave out|didn't)\b/.test(words);
  for (const [pattern, question] of SHOWN) if (pattern.test(words)) wish[question] = !without;
  return wish;
}
