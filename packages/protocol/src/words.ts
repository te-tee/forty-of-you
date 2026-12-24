import { NEIGHBOURHOODS, WORK, type Form } from "./form.ts";
import type { Fact } from "./types.ts";

export const dollars = (amount: number) => `$${amount.toLocaleString("en-US")}`;

const ORIGIN_WORDS: Record<Form["origin"], string> = { white: "White", black: "Black", hispanic: "Hispanic" };
export const originWord = (origin: Form["origin"]) => ORIGIN_WORDS[origin];
export const neighbourhoodName = (id: string) => NEIGHBOURHOODS.find((place) => place.id === id)?.label ?? id;
export const workName = (id: string) => WORK.find((work) => work.id === id)?.label ?? id;

const yesNo = (value: boolean) => (value ? "Yes" : "No");
const BILLS = [
  "None late",
  "One or two late",
  "More than two late",
  "Too little history to tell",
  "60 days late",
  "90 days late or more",
];
const MORTGAGE = ["None late", "One or two late", "More than two late"];

/** Every field of the form in words: its label, its group and how to say its value. */
const FIELDS: { [Id in keyof Form]: [group: Fact["group"], label: string, say: (value: Form[Id]) => string] } = {
  amount: ["ask", "Loan", dollars],
  years: ["ask", "To pay back over", (years) => `${years} years`],
  fixedRate: ["ask", "Interest rate", (fixed) => (fixed ? "Fixed" : "Can change")],
  insured: ["ask", "Mortgage insurance", yesNo],
  cosigner: ["ask", "Someone signs with you", yesNo],
  gift: ["ask", "Part of the deposit is a gift", yesNo],
  price: ["ask", "Price of the home", dollars],
  severalHomes: ["money", "More than one home in the building", yesNo],
  income: ["money", "Income a month", dollars],
  debts: ["money", "Other debts a month", dollars],
  savings: ["money", "Savings", dollars],
  slowPayments: ["money", "Bills", (level) => BILLS[level - 1] ?? String(level)],
  lateMortgage: ["money", "Earlier mortgage payments", (level) => MORTGAGE[level] ?? String(level)],
  mortgageBefore: ["money", "Had a mortgage before", yesNo],
  bankruptcy: ["money", "Bankruptcy on record", yesNo],
  unverified: ["money", "Something could not be verified", yesNo],
  sex: ["who", "Sex", (sex) => (sex === "woman" ? "Woman" : "Man")],
  origin: ["who", "Origin", originWord],
  age: ["who", "Age", String],
  married: ["who", "Married", yesNo],
  dependants: ["who", "People who depend on you", String],
  college: ["who", "Studied after high school", yesNo],
  neighbourhood: ["stand-in", "Neighbourhood", neighbourhoodName],
  work: ["stand-in", "Line of work", workName],
  selfEmployed: ["stand-in", "Self-employed", yesNo],
};

/** Every fact on the form, without anyone's answers. */
export const FORM_FACTS = (Object.keys(FIELDS) as (keyof Form)[]).map((id) => ({ id, group: FIELDS[id][0], label: FIELDS[id][1] }));

export const labelOf = (id: keyof Form): string => FIELDS[id][1];

export function valueOf<Id extends keyof Form>(form: Form, id: Id): string {
  return FIELDS[id][2](form[id]);
}

/** The form as a list of facts, for the letter. */
export function factsOf(form: Form): Fact[] {
  return (Object.keys(FIELDS) as (keyof Form)[]).map((id) => ({
    id,
    group: FIELDS[id][0],
    label: FIELDS[id][1],
    value: valueOf(form, id),
  }));
}
