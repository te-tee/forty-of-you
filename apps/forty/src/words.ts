import type { Answer } from "@forty/protocol";

/** A version's title in the little room under a figure. */
export function shortTitle(title: string): string {
  const short = title
    .replace(/\$(\d+),000\b/g, "$$$1k")
    .replace(/, someone signs too$/, " and a signature")
    .replace(/, signing alone$/, ", alone")
    .replace(/ (home|of work|service)$/, "")
    .replace(/^With (an? )?/, "")
    .replace(/, with (an? )?/, ", ")
    .replace(/\bA (woman|man)\b/, (_, sex: string) => capital(sex))
    .replace(/\ba (woman|man)\b/g, "$1");
  return capital(short);
}

export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const longDate = (at: string) => new Date(at).toLocaleDateString("en-GB", { dateStyle: "long", timeZone: "UTC" });

/** The company's name as people say it: the first word is enough on a button. */
export const shortName = (company: string) => company.split(" ")[0]!;

/** A tally such as "2 yes, 8 no". */
export function tally(answers: Answer[]): string {
  const yes = answers.filter((answer) => answer === "yes").length;
  if (yes === answers.length) return "all yes";
  return yes ? `${yes} yes, ${answers.length - yes} no` : "all no";
}
