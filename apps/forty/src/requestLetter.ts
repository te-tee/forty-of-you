import { listed } from "@forty/protocol";
import { rightsFor, type AboutId, type PlaceId } from "./rights.ts";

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
}

/** What someone can wonder about in their own letter. */
export const WONDERS = ["name", "age", "sex", "origin", "family", "neighbourhood", "work"];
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
export function requestLetter({ place, about, company, person, decision, wonders }: RequestDetails): string {
  const facts = listed(wonders?.length ? wonders : COMMON, "or");
  const { rules, answer } = rightsFor(place, about);
  const law = rules.length ? rules.map(({ letter }) => letter).join("\n\n") : UNKNOWN_LAW;
  return `Dear ${company},

I am writing about ${decision}. I understand that an automated system took part in it.

Please tell me:

1. Which facts about me the system used.
2. The main reasons for the answer.
3. Whether the answer would have been different if my ${facts} had been different and everything else the same.
4. The smallest change in what I asked for that would have changed the answer.

Please also have a person who can change the answer look at it again.

${law}

Please answer within ${answer.days} days.

You can answer the third and fourth question without showing how your system works. Forty of You explains one way: you prove the answers, and the system stays secret.

Kind regards,
${person}`;
}
