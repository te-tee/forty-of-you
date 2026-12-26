import { listed } from "@forty/protocol";
import { rightsFor, type AboutId, type PlaceId, type RuleId } from "./rights.ts";

export interface RequestDetails {
  /** Where they live and what it was about decide which rule the letter can name. */
  place: PlaceId;
  about: AboutId;
  company: string;
  person: string;
  /** What was decided on, such as "your decision on my loan application, QB-1A2B3C4D". */
  decision: string;
  /** The facts they wonder about. Without any, the letter names the most common ones. */
  wonders?: string[];
  /** The reason that the company's own letter gives, word for word. */
  reason?: string | null;
}

/** Stand in the letter until the visitor fills them in. */
export const EMPTY_COMPANY = "team";
export const EMPTY_NAME = "[your name]";

/** What someone can wonder about in their own letter. */
export const WONDERS = ["name", "age", "sex", "origin", "family", "neighbourhood", "work", "health", "religion", "schooling"];
const COMMON = ["name", "age", "sex", "origin", "family", "neighbourhood"];

/** How the letter names a decision without a number. */
export const DECISIONS: Record<AboutId, string> = {
  loan: "your decision on my application for a loan",
  job: "your decision on my job application",
  home: "your decision on my application to rent a home",
  insurance: "your decision on my application for insurance",
  other: "your decision on my application",
};

const UNKNOWN_LAW = "Please tell me which rule applies where I live, if one does.";

/** A letter that asks a company to answer the question itself, for when it will not take part here. */
export function requestLetter({ place, about, company, person, decision, wonders, reason }: RequestDetails): string {
  const { rules, answer } = rightsFor(place, about);
  return inEnglish({
    company,
    person,
    decision,
    facts: listed(wonders?.length ? wonders : COMMON, "or"),
    law: rules.length ? rules.map(({ letter }) => letter).join("\n\n") : UNKNOWN_LAW,
    days: answer.days,
    reason: reason ?? null,
  });
}

/** What every letter says, whatever its language. */
export interface LetterParts {
  company: string;
  person: string;
  decision: string;
  facts: string;
  law: string;
  days: number;
  reason: string | null;
}

/** The same letter in another language, with the rules it can name there. */
export interface LetterWords {
  decisions: Record<AboutId, string>;
  /** In the order of `WONDERS`. */
  wonders: string[];
  or: string;
  laws: Partial<Record<RuleId, string>>;
  unknownLaw: string;
  write(parts: LetterParts): string;
}

/** Writes the letter in another language. */
export function letterIn({ decisions, wonders: names, or, laws, unknownLaw, write }: LetterWords, details: Omit<RequestDetails, "decision">): string {
  const { place, about, company, person, wonders, reason = null } = details;
  const { rules, answer } = rightsFor(place, about);
  const facts = (wonders?.length ? wonders : COMMON).map((fact) => names[WONDERS.indexOf(fact)]!);
  // A rule without words in this language would be missing from the letter, so that must not pass in silence.
  const said = rules.map(({ id }) => {
    const law = laws[id];
    if (!law) throw new Error(`The rule "${id}" has no words in this language.`);
    return law;
  });
  return write({ company, person, decision: decisions[about], facts: listed(facts, or), law: said.join("\n\n") || unknownLaw, days: answer.days, reason });
}

const inEnglish = ({ company, person, decision, facts, law, days, reason }: LetterParts) => `Dear ${company},

I am writing about ${decision}. I understand that an automated system took part in it.${reason ? ` You give this reason: “${reason}”. Please tell me which facts about me it rests on.` : ""}

Please tell me:

1. Which facts about me the system used.
2. The main reasons for the answer.
3. Whether the answer would have been different if my ${facts} had been different and everything else the same.
4. The smallest change in what I asked for that would have changed the answer.

Please also have a person who can change the answer look at it again.

${law}

Please answer within ${days} days.

You can answer the third and fourth question without showing how your system works. Forty of You explains one way: you prove the answers, and the system stays secret.

Kind regards,
${person}`;
