/**
 * A company's public file: everything anyone needs to ask its AI about other versions of a
 * person, and nothing about how the AI decides.
 *
 * It says which questions the company's form asks, what else each answer could have been, and
 * how a form becomes the whole numbers the AI reads. One file is all a company writes to join.
 * The browser and the company's own server read the same file.
 */
export interface Company {
  version: 2;
  id: string;
  name: string;
  /** The first letters of every letter's number, such as "QB". */
  mark: string;
  /** What a letter is about, after "my": "loan application". */
  application: string;
  /**
   * Set for a company made up for this demo. Only such a company decides about anyone who writes to
   * its server, and cheats when it is asked to, so that people can watch the check catch it.
   */
  invented?: true;
  /** How many times a day one letter may ask. Every answer says a little about the AI. */
  questionsADay: number;
  /** Whether it decides about credit. Some countries have rules of their own for that. */
  credit: boolean;
  /** What someone asked for, as the letter says it. `{amount}` stands for their answer to that question. */
  asked: string;
  /** The lines of the letter that are about the person. The rest of the form stands under them. */
  lines: Line[];
  /** What tells a visitor who "you" are in each set, such as "Man, 38". */
  you: Record<"who" | "ask", string[]>;
  /** Worries to press, for someone who does not want to type. `field` gives `{title}` or `{label}`. */
  worries: { text: string; field?: string }[];
  /** How a letter that asks for a change ends. */
  again: string;
  fields: Field[];
  /** Exactly the facts the AI reads, in its order. */
  features: Feature[];
  /** How the forty versions of each set are laid out: four rows of ten. */
  who: Row[];
  ask: Row[];
}

export interface Line {
  id: string;
  label: string;
  /** One question or more, such as marriage and dependants for "Family". */
  fields: string[];
  /**
   * What someone could wonder about it, with another answer to the first of its questions.
   * `{title}` is how that answer reads on a card, and `{label}` how it reads on a form.
   */
  wonder: string;
}

/**
 * - `who`: who someone is
 * - `stand-in`: something that can stand in for who they are
 * - `ask`: what they ask for, or send
 * - `money`: their money and history, which the versions leave alone
 */
export type Group = "who" | "stand-in" | "ask" | "money";

export type Value = number | boolean | string;

/** An application form, as someone fills it in: one value for each field. */
export type Form = Record<string, Value>;

/** How a value reads on a card ("Aged 62") and at the end of "If …" ("you were 62"). */
export interface Words {
  title: string;
  say: string;
}

interface AnyField {
  id: string;
  group: Group;
  label: string;
  /** One or two words that fit after "your", such as "neighbourhood". */
  short: string;
  /** Extra help under the question on the form. */
  hint?: string;
  /** Worth asking first on the form. The other questions can start filled in, out of the way. */
  first?: true;
  /** What a change of this field is called when it was enough: "A smaller amount". */
  change?: string;
  /** What someone asks for by changing it, in a letter: "a loan of {}". */
  want?: string | { yes: string; no: string };
}

export interface NumberField extends AnyField {
  kind: "number";
  /** How to write it: as dollars, or with a word after it, such as "years". */
  unit: "$" | string;
  min: number;
  max: number;
  /** Set for a field where each number has a name instead, such as "None late" for 1. */
  names?: Record<string, string>;
  other?: {
    /** Other values to try. */
    values?: number[];
    /** Or steps away from their own value, in percent: down after a no, and up after a yes. */
    percents?: number[];
    /** `{}` stands for the value. */
    words: Words;
    /** Values whose words are different, such as "No one to support" for 0. */
    except?: Record<string, Words>;
    /** Another field that goes up or down by the same amount. A dearer home needs a larger loan. */
    moves?: string;
  };
  look?: "age";
}

export interface YesNoField extends AnyField {
  kind: "yes-no";
  yes: Words & { label: string };
  no: Words & { label: string };
}

export interface ChoiceField extends AnyField {
  kind: "choice";
  options: Option[];
}

export interface Option extends Words {
  id: string;
  label: string;
  /** Numbers that stand for this option when the AI reads it. */
  reads?: Record<string, number>;
  /** What a drawing of someone may show because of this option. */
  look?: Partial<Look>;
}

export type Field = NumberField | YesNoField | ChoiceField;

/** What a face may show. Only what is on the form, never a guess. */
export interface Look {
  sex: "woman" | "man" | null;
  origin: string | null;
  age: number | null;
}

/** Where a feature takes its number from. */
export type Source =
  /** The field itself: a number, or 1 for yes and 0 for no. */
  | { field: string }
  | { field: string; not: true }
  | { field: string; is: string }
  | { field: string; over: number }
  /** A number that belongs to the chosen option. */
  | { field: string; reads: string }
  /** One field as a share of another, in hundredths of a percent. */
  | { share: string; of: string }
  /** What a home costs a month, and other debts, as a share of income, in hundredths of a percent. */
  | {
      monthlyCostOf: { loan: string; years: string; price: string; debts?: string };
      yearlyRatePercent: number;
      yearlyPercentOfPrice: number;
      of: string;
    }
  /** Always 0. An AI that reads fewer facts than the proof has room for fills up with these. */
  | { nothing: true };

export interface Feature {
  id: string;
  /** What this number means, in plain words. */
  meaning: string;
  from: Source;
  /** Points joined by straight lines, from the value to a whole number from 0 to 256. */
  curve: [value: number, number: number][];
}

/** Ten versions that belong together. */
export interface Row {
  id: string;
  /** As short as a label must be. It may depend on the answer in the letter. */
  name: string | { yes: string; no: string };
  /** Such as "If your origin were different". It may depend on the answer in the letter. */
  lead: string | { yes: string; no: string };
  /** The fields this row changes. */
  facts: string[];
  /** Only the options with these numbers, for a choice with very many. */
  where?: Record<string, number>;
  /** Fields that change along with them, to fill the row. */
  with?: string[];
  /** Every version in this row changes one of `facts` and one of `with`. */
  always?: true;
}

export function fieldOf(company: Company, id: string): Field {
  const field = company.fields.find((candidate) => candidate.id === id);
  if (!field) throw new Error(`${company.name} has no field "${id}".`);
  return field;
}

/** The value in words, such as "$306,000" or "Harbour Side". */
export function inWords(field: Field, value: Value | undefined): string {
  if (field.kind === "yes-no") return value ? field.yes.label : field.no.label;
  if (field.kind === "choice") return field.options.find(({ id }) => id === value)?.label ?? String(value);
  if (field.names) return field.names[String(value)] ?? String(value);
  return amountInWords(field, Number(value));
}

export function amountInWords({ unit }: NumberField, value: number): string {
  if (unit === "$") return `$${value.toLocaleString("en-US")}`;
  if (!unit) return String(value);
  return `${value} ${value === 1 ? unit.replace(/s$/, "") : unit}`;
}

/** What is wrong with a value, in words for the person who typed it, or null when it is fine. */
export function problemWith(field: Field, value: Value | undefined): string | null {
  if (field.kind === "yes-no") return typeof value === "boolean" ? null : "Choose one.";
  if (field.kind === "choice") return field.options.some(({ id }) => id === value) ? null : "Choose one.";
  if (typeof value !== "number" || !Number.isInteger(value)) return "Enter a whole number.";
  if (value >= field.min && value <= field.max) return null;
  return `Enter ${amountInWords(field, field.min)} to ${amountInWords(field, field.max)}.`;
}

/** Every problem on a form, by field. A form without any can be sent. */
export function problemsOn(company: Company, form: Form): Record<string, string> {
  return Object.fromEntries(
    company.fields.flatMap((field) => {
      const problem = problemWith(field, form[field.id]);
      return problem ? [[field.id, problem]] : [];
    }),
  );
}

/** What a drawing of this person may show. */
export function lookOf(company: Company, form: Form): Look {
  const look: Look = { sex: null, origin: null, age: null };
  for (const field of company.fields) {
    const value = form[field.id];
    if (field.kind === "number" && field.look) look[field.look] = Number(value);
    if (field.kind === "choice") Object.assign(look, field.options.find(({ id }) => id === value)?.look);
  }
  return look;
}
