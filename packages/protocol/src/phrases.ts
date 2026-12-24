import { fieldOf, inWords, type Company, type Form } from "./company.ts";
import type { Answer, Change, SetId } from "./types.ts";
import { anotherValue, listed, lowered, wordsFor } from "./versions.ts";

/** What the letter says someone asked for, in pieces. The ones with a `field` are that person's own answers. */
export function askedOn(company: Company, form: Form): { text: string; field?: string }[] {
  return company.asked.split(/\{(\w+)\}/).map((text, index) => {
    // Every second piece was between braces.
    return index % 2 ? { text: inWords(fieldOf(company, text), form[text]), field: text } : { text };
  });
}

/** The lines of the letter that are about the person. */
export function linesOn(company: Company, form: Form): { id: string; label: string; value: string; fields: string[] }[] {
  return company.lines.map(({ id, label, fields }) => {
    const values = fields.map((name) => {
      const field = fieldOf(company, name);
      return fields.length > 1 ? wordsFor(field, form[name]!).title : inWords(field, form[name]);
    });
    return { id, label, fields, value: values.map((value, index) => (index ? lowered(value) : value)).join(", ") };
  });
}

/** What someone could wonder about each of those lines, such as "You, as a woman?". */
export function wondersOn(company: Company, form: Form): { id: string; text: string }[] {
  return company.lines.map(({ id, fields, wonder }) => ({ id, text: filled(company, form, "no", wonder, fields[0]!) }));
}

/** Worries to press, about another value than the one on this form. */
export function worriesFor(company: Company, form: Form, answer: Answer): string[] {
  return company.worries.map(({ text, field }) => (field ? filled(company, form, answer, text, field) : text));
}

function filled(company: Company, form: Form, answer: Answer, template: string, name: string): string {
  const field = fieldOf(company, name);
  const value = anotherValue(field, form[name]!, answer);
  const label = inWords(field, value);
  return template
    .replace("{title}", () => lowered(wordsFor(field, value).title))
    .replace("{label}", () => label[0]!.toLowerCase() + label.slice(1));
}

/** The names of the four rows, as short as a label must be. */
export function rowNames(company: Company, set: SetId, ids: string[], answer: Answer, worries: string[]): string[] {
  return ids.map((id) => {
    if (set === "who" && id === "together") {
      const facts = listed(worries.map((name) => fieldOf(company, name).short));
      return `${facts[0]!.toUpperCase()}${facts.slice(1)} together`;
    }
    const { name } = company[set].find((row) => row.id === id)!;
    return typeof name === "string" ? name : name[answer];
  });
}

/** Who "you" are in a set, such as "Man, 38". */
export const youIn = (company: Company, form: Form, set: SetId) =>
  company.you[set].map((name) => inWords(fieldOf(company, name), form[name])).join(", ");

/** The changes of a version, as something one can ask for in a letter: "a loan of $280,000". */
export function wantedBy(company: Company, changes: Change[]): string {
  const wants = changes.map(({ fact, to }) => {
    const field = fieldOf(company, fact);
    const { want = "{}" } = field;
    if (typeof want === "string") return want.replace("{}", () => to[0]!.toLowerCase() + to.slice(1));
    return field.kind === "yes-no" && to === field.yes.label ? want.yes : want.no;
  });
  return listed(wants);
}
