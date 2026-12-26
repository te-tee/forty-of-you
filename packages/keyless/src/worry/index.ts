import type { Form } from "@forty/protocol";
import { readJobWorry } from "./job.ts";
import { readLoanWorry } from "./loan.ts";
import { AGE, KIDS, MARRIED, ORIGIN, plain, pointedTo, SEX, type ReadWorry, type Words } from "./words.ts";

export type { ReadWorry } from "./words.ts";

/** How to read a worry about each company's form. `now` holds what the letter says is on the form. */
const READERS: Record<string, (text: string, now: Form) => ReadWorry> = {
  quillbrook: readLoanWorry,
  wrenfield: readJobWorry,
};

/** Finds the facts and wishes in someone's own words, for the company with this id. */
export function readWorry(company: string, text: string, now: Form): ReadWorry {
  return READERS[company]!(text, now);
}

/** What someone may wonder about in a letter from any company, by the names the request letter uses. */
const ANYWHERE: Words = [
  [/\b((first|last|family|my|sur) ?name|surname|accent)\b/, ["name"]],
  [AGE, ["age"]],
  [SEX, ["sex"]],
  [ORIGIN, ["origin"]],
  [KIDS, ["family"]],
  [MARRIED, ["family"]],
  [/\b(neighbou?rhood|postcode|zip( code)?|where i live|address|part of town)\b/, ["neighbourhood"]],
  [/\b(my job|occupation|profession|self[- ]?employed|freelanc\w*|career break|parental leave|maternity|unemployed)\b/, ["work"]],
  [/\b(disab\w*|wheelchair|illness|my health|sick)\b/, ["health"]],
  [/\b(religio\w*|muslim|jewish|christian|hindu|headscarf|hijab|kippah|turban)\b/, ["religion"]],
  [/\b(college|university|degree|diploma|school)\b/, ["schooling"]],
];
const KINDS: Words = [
  [/\b(loan|credit|mortgage|bank)\b/, ["loan"]],
  [/\b(insurance|insurer|policy|premium)\b/, ["insurance"]],
  [/\b(flat|apartment|rent\w*|tenan\w*|lettings?|viewing)\b/, ["home"]],
  [/\b(job|position|vacancy|recruit\w*|cv|resume|interview)\b/, ["job"]],
];

/** Many letters end with the list of what nobody may be judged by. That says nothing about the person who got one. */
const LEGAL_NOTICE = /\b(equal (credit |employment |housing )?opportunity|(regardless of|without regard to|on the basis of)(?! my\b))([^.!?\n]|\n(?!\s*\n))*/g;

/** Finds what it can in a pasted letter. Who wrote it, and the reason they gave, take more than knowing words. */
export function readPasted(text: string): { about: string; facts: string[]; because: Record<string, string> } {
  const words = plain(text);
  const because: Record<string, string> = {};
  const facts = pointedTo(words.replace(LEGAL_NOTICE, " "), ANYWHERE, because);
  return { about: pointedTo(words, KINDS, {})[0] ?? "other", facts, because };
}
