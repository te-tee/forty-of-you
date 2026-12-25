import type { Form } from "@forty/protocol";
import { readJobWorry } from "./job.ts";
import { readLoanWorry } from "./loan.ts";
import type { ReadWorry } from "./words.ts";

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
