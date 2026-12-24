import { listed } from "@forty/protocol";

/** Where someone lives decides which rule the letter can name. */
export const PLACES = {
  eu: "In the European Union",
  us: "In the United States",
  other: "Somewhere else",
} as const;
export type PlaceId = keyof typeof PLACES;

export interface RequestDetails {
  place: PlaceId;
  company: string;
  person: string;
  /** What was decided on, such as "my loan application, QB-1A2B3C4D". */
  decision: string;
  /** Whether it was about credit, or null when nobody said. */
  credit: boolean | null;
  /** The facts they wonder about. Without any, the letter names the most common ones. */
  wonders?: string[];
}

/** What someone can wonder about in their own letter. */
export const WONDERS = ["name", "age", "sex", "origin", "family", "neighbourhood", "work"];
const COMMON = ["name", "age", "sex", "origin", "family", "neighbourhood"];

const SOURCES: Record<PlaceId, { label: string; url: string } | null> = {
  eu: {
    label: "The Court of Justice of the EU on case C-203/22",
    url: "https://curia.europa.eu/jcms/upload/docs/application/pdf/2025-02/cp250022en.pdf",
  },
  us: {
    label: "Regulation B, section 1002.9",
    url: "https://www.consumerfinance.gov/rules-policy/regulations/1002/9",
  },
  other: null,
};

/** The page behind the rule the letter names, if it names one. */
export const sourceOf = ({ place, credit }: RequestDetails) => (place === "us" && credit === false ? null : SOURCES[place]);

const UNKNOWN_LAW = "Please tell me which rule applies where I live, if one does, and answer within 30 days.";
const CREDIT_LAW = `If you have not already sent me the reasons, I ask for them under the Equal Credit Opportunity Act and Regulation B (12 CFR 1002.9). The reasons should be specific and name the principal reasons. A general policy or a score below a cutoff is not enough. Please answer within 30 days.`;

const LAW: Record<PlaceId, (credit: boolean | null) => string> = {
  eu: () =>
    `I ask under Article 15(1)(h) of the GDPR. In case C-203/22 (27 February 2025) the Court of Justice of the EU said that a clear explanation may tell a person how far a variation in their personal data would have led to a different result. That is what I would like to know. Please answer within one month.`,
  // That Act is about credit only. A letter must not lean on a rule that does not apply.
  us: (credit) => {
    if (credit === false) return UNKNOWN_LAW;
    return credit ? CREDIT_LAW : `If this was about credit: ${CREDIT_LAW}`;
  },
  other: () => UNKNOWN_LAW,
};

/** A letter that asks a company to answer the question itself, for when it will not take part here. */
export function requestLetter({ place, company, person, decision, credit, wonders }: RequestDetails): string {
  const facts = listed(wonders?.length ? wonders : COMMON, "or");
  return `Dear ${company},

I am writing about ${decision}. I understand that an automated system took part in it.

Please tell me:

1. Which facts about me the system used.
2. The main reasons for the answer.
3. Whether the answer would have been different if my ${facts} had been different and everything else the same.
4. The smallest change in what I asked for that would have changed the answer.

${LAW[place](credit)}

You can answer the third and fourth question without showing how your system works. Forty of You explains one way: you prove the answers, and the system stays secret.

Kind regards,
${person}`;
}
