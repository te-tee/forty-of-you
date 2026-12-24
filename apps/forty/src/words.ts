import {
  dollars,
  inWords,
  NEIGHBOURHOODS,
  neighbourhoodName,
  ORIGINS,
  originWord,
  WORK,
  workName,
  type Answer,
  type Form,
  type SetId,
  type WhoFact,
} from "@forty/protocol";

/** The lines of the letter about who someone is. Several facts can share a line. */
export type LineId = "age" | "sex" | "origin" | "family" | "home" | "work";

export const LINE_OF: Record<WhoFact, LineId | null> = {
  age: "age",
  sex: "sex",
  origin: "origin",
  married: "family",
  dependants: "family",
  neighbourhood: "home",
  work: "work",
  selfEmployed: "work",
  college: null,
};

/** The facts that `linesOf` says, so that the rest of the letter does not say them again. */
export const SAID_ABOVE = ["age", "sex", "origin", "married", "dependants", "neighbourhood", "work", "amount", "price"];

export function linesOf(form: Form): { id: LineId; label: string; value: string }[] {
  const family = [form.married ? "Married" : "Not married", form.dependants ? `${form.dependants} to support` : "no one to support"];
  return [
    { id: "age", label: "Age", value: String(form.age) },
    { id: "sex", label: "Sex", value: form.sex === "woman" ? "Woman" : "Man" },
    { id: "origin", label: "Origin", value: originWord(form.origin) },
    { id: "family", label: "Family", value: family.join(", ") },
    { id: "home", label: "Lives in", value: neighbourhoodName(form.neighbourhood) },
    { id: "work", label: "Works in", value: workName(form.work) },
  ];
}

const otherSex = (form: Form) => (form.sex === "woman" ? "man" : "woman");

/** What the paper people on the first page wonder, each about one line of the letter. */
export function questionsAbout(form: Form): { id: LineId; text: string }[] {
  const home = NEIGHBOURHOODS.find(({ id }) => id !== form.neighbourhood)!.label;
  const work = WORK.find(({ id }) => id !== form.work)!.label.toLowerCase();
  const origin = ORIGINS.find((other) => other !== form.origin)!;
  return [
    { id: "sex", text: `You, as a ${otherSex(form)}?` },
    { id: "age", text: `You, at ${form.age < 45 ? 58 : 28}?` },
    { id: "home", text: `You, living in ${home}?` },
    { id: "family", text: form.married ? "You, not married?" : "You, married?" },
    { id: "origin", text: `You, if you were ${originWord(origin)}?` },
    { id: "work", text: `You, working in ${work}?` },
  ];
}

/** Worries to press, for someone who does not want to type. */
export function readyWorries(form: Form, answer: Answer): string[] {
  const other = Math.round((form.amount * (answer === "no" ? 0.92 : 1.3)) / 1_000) * 1_000;
  return [
    `What if I were a ${otherSex(form)}?`,
    "Was it where I live?",
    `What if I asked for ${dollars(other)}?`,
  ];
}

/** The name of a row of ten, as short as a label must be. */
export function rowName(set: SetId, id: string, answer: Answer, worries: string[]): string {
  if (set === "who") {
    if (id === "together") return `${capital(inWords(worries))} together`;
    return { age: "Age and family", sex: "Sex", origin: "Origin", place: "Home and work" }[id] ?? id;
  }
  const less = answer === "no";
  return {
    amount: less ? "A smaller loan" : "A larger loan",
    home: less ? "A cheaper home" : "A dearer home",
    terms: "Other terms",
    together: "Both together",
  }[id] ?? id;
}

/** A version's title in the little room under a figure. */
export function shortTitle(title: string): string {
  return title
    .replace(/\$(\d+),000\b/g, "$$$1k")
    .replace(/, someone signs too$/, " and a signature")
    .replace(/, signing alone$/, ", alone")
    .replace(/ home$/, "")
    .replace(/\bA (woman|man)\b/, (_, sex: string) => capital(sex))
    .replace(/\ba (woman|man)\b/g, "$1");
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
