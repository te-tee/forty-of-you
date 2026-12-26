import { amountInWords, fieldOf, problemWith, type Company, type Field, type Form, type Value } from "@forty/protocol";

/** An answer to one question of a form, in the words an agent passes on. */
export interface SaidAnswer {
  question: string;
  value: string;
}

/** What an agent may read about a question: its id, its words and which answers it takes. */
export function describeField(field: Field) {
  const { id, label, hint } = field;
  return { id, asks: label, ...(hint && { note: hint }), answers: answersTo(field) };
}

export function answersTo(field: Field): string {
  if (field.kind === "yes-no") return `yes (${field.yes.label}) or no (${field.no.label})`;
  if (field.kind === "choice") return `one of: ${field.options.map(({ label }) => label).join(", ")}`;
  if (field.names) return Object.entries(field.names).map(([value, name]) => `${value} (${name})`).join(", ");
  return `a whole number from ${amountInWords(field, field.min)} to ${amountInWords(field, field.max)}`;
}

/** Turns answers in words into values of the form. Anything unclear comes back as a problem. */
export function readAnswers(company: Company, answers: SaidAnswer[]): { form: Form; problems: string[] } {
  const form: Form = {};
  const problems: string[] = [];
  for (const { question, value } of answers) {
    if (!company.fields.some(({ id }) => id === question)) {
      problems.push(`${company.name} has no question "${question}".`);
      continue;
    }
    const field = fieldOf(company, question);
    const read = readValue(field, value.trim());
    const problem = problemWith(field, read);
    if (problem) problems.push(`${field.label}: ${problem} It takes ${answersTo(field)}.`);
    else form[question] = read!;
  }
  return { form, problems };
}

function readValue(field: Field, said: string): Value | undefined {
  const words = said.toLowerCase();
  if (field.kind === "number") {
    const digits = words.replace(/[$,\s]/g, "");
    return /^\d+/.test(digits) ? Number(/^\d+(\.\d+)?/.exec(digits)![0]) : undefined;
  }
  if (field.kind === "yes-no") {
    if (["yes", "true", field.yes.label.toLowerCase()].includes(words)) return true;
    return ["no", "false", field.no.label.toLowerCase()].includes(words) ? false : undefined;
  }
  return field.options.find(({ id, label }) => id === words || label.toLowerCase() === words)?.id;
}
