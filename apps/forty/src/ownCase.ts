import { companyWithId, type Company, type Form } from "@forty/protocol";
import type { Application } from "./applications.ts";
import { startingForm } from "./journey.ts";

/** What a visitor has filled in so far. It stays in this page, and nothing is sent before they press the button. */
export interface OwnCase {
  /** The company whose form is open. */
  company: string;
  person: string;
  /** The answers on each company's form. A number that is not one yet is `NaN`. */
  forms: Record<string, Form>;
}

/** Each form starts filled in, so that someone can change only what matters to them. */
export const newCase = (company: string): OwnCase => ({ company, person: "", forms: {} });

export const formIn = ({ company, forms }: OwnCase): Form => forms[company] ?? startingForm(companyWithId(company));

/** The same case with one answer changed. */
export function answered(own: OwnCase, field: string, value: Form[string]): OwnCase {
  return { ...own, forms: { ...own.forms, [own.company]: { ...formIn(own), [field]: value } } };
}

/** The case behind a letter, to change something and send it again. */
export function caseOf({ company, person, form }: Application, { forms }: OwnCase): OwnCase {
  return { company, person, forms: { ...forms, [company]: form } };
}

/** The questions to show first, and the ones that can wait. */
export function sorted({ fields }: Company) {
  return { first: fields.filter(({ first }) => first), later: fields.filter(({ first }) => !first) };
}
