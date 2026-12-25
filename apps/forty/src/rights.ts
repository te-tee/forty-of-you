/**
 * What a company owes someone it said no to with the help of a machine, by where they live and what it was
 * about. Every rule here names the page we read it on. A place we know no rule for says so.
 */

export const PLACES = {
  eu: "European Union",
  uk: "United Kingdom",
  california: "California",
  colorado: "Colorado",
  us: "Another US state",
  quebec: "Quebec",
  other: "Somewhere else",
} as const;
export type PlaceId = keyof typeof PLACES;

export const ABOUTS = {
  loan: "A loan",
  job: "A job",
  home: "A home to rent",
  insurance: "Insurance",
  other: "Something else",
} as const;
export type AboutId = keyof typeof ABOUTS;

export interface Link {
  label: string;
  url: string;
}

/** Names a rule, so that realLetter.words.ts can say it in another language. */
export type RuleId = "eu" | "uk" | "california" | "colorado" | "quebec" | "us-credit" | "us-job" | "us-report";
export type NextId = "eu" | "uk" | "california" | "colorado" | "quebec" | "loan" | "job" | "home";

export interface Rule {
  id: RuleId;
  /** The sentences in the letter that lean on it. */
  letter: string;
  /** What it gives them, in plain words. */
  gives: string;
  /** The page it was read on. */
  source: Link;
}

export interface Rights {
  rules: Rule[];
  /** How long the company has, and whether a rule says so or only this letter. */
  answer: { days: number; ruled: boolean };
  /** What to do when no answer comes, or a bad one. */
  next: (Link & { id: NextId; text: string }) | null;
}

const EU: Rule = {
  id: "eu",
  letter:
    "I ask under Article 15(1)(h) of the GDPR. In case C-203/22 (27 February 2025) the Court of Justice of the EU said that a clear explanation may tell a person how far a variation in their personal data would have led to a different result. That is what I would like to know.",
  gives: "A clear explanation of how the system came to its answer about you, when it decided without a person.",
  source: {
    label: "The EU’s highest court, case C-203/22",
    url: "https://curia.europa.eu/jcms/upload/docs/application/pdf/2025-02/cp250022en.pdf",
  },
};

const UK: Rule = {
  id: "uk",
  letter:
    "I ask under Articles 15 and 22C of the UK GDPR for information about this decision, for a person to look at it again, and for a way to give my view and to contest it.",
  gives: "Information about the decision, a person who looks again, and a way to contest it, when the system decided without a person.",
  source: {
    label: "The UK act of 2025, section 80",
    url: "https://www.legislation.gov.uk/ukpga/2025/18/section/80/enacted",
  },
};

const CALIFORNIA: Rule = {
  id: "california",
  letter:
    "If the California Consumer Privacy Act covers you and this decision, I ask for access to information about your automated decisionmaking under 11 CCR § 7222: what it was for, its logic, and how it was used to reach this decision about me.",
  gives: "In plain words: what the system was for, its logic, and how it led to your answer. From January 1, 2027, for larger businesses that let a system decide.",
  source: {
    label: "California’s rules, section 7222",
    url: "https://cppa.ca.gov/regulations/pdf/ccpa_updates_cyber_risk_admt_appr_text.pdf",
  },
};

const COLORADO: Rule = {
  id: "colorado",
  letter:
    "For a decision made on or after January 1, 2027, I ask under Colorado law (C.R.S. 6-1-1704 and 6-1-1705) for a plain description of the decision and of the part your system played in it, for the personal data it used and how to correct it, and for a review by a person who can change the answer.",
  gives: "Within 30 days of a no: the part the system played. When you ask: the data it used, a way to correct it, and a review by a person where that is reasonable. For decisions from January 1, 2027.",
  source: { label: "Colorado’s act, SB 26-189", url: "https://leg.colorado.gov/bills/SB26-189" },
};

const QUEBEC: Rule = {
  id: "quebec",
  letter:
    "I ask under section 12.1 of the Act respecting the protection of personal information in the private sector for the personal information used in this decision, for the reasons and the principal factors and parameters that led to it, and for a chance to give my view to someone who can review it.",
  gives: "The information used, the reasons and main factors, a way to correct it, and a person to give your view to, when only a system decided.",
  source: { label: "Quebec’s act, section 12.1", url: "https://www.legisquebec.gouv.qc.ca/en/pdf/cs/P-39.1.pdf" },
};

const US_CREDIT: Rule = {
  id: "us-credit",
  letter:
    "If you have not already sent me the reasons, I ask for them under the Equal Credit Opportunity Act and Regulation B (12 CFR 1002.9). The reasons should be specific and name the principal reasons. A general policy or a score below a cutoff is not enough.",
  gives: "The specific main reasons for a no to credit. Ask within 60 days of the decision.",
  source: { label: "Regulation B, section 1002.9", url: "https://www.consumerfinance.gov/rules-policy/regulations/1002/9" },
};

const US_JOB: Rule = {
  id: "us-job",
  letter:
    "Title VII of the Civil Rights Act covers hiring. The EEOC says that this includes a person’s name, where it is linked to race or ethnicity. I do not say that this is what happened. I ask because I cannot see it from outside.",
  gives: "No national law makes an employer explain an AI’s answer. The letter asks anyway, and names the law that covers hiring, and names too.",
  source: { label: "The EEOC on race and color", url: "https://www.eeoc.gov/laws/guidance/section-15-race-and-color-discrimination" },
};

const US_REPORT: Rule = {
  id: "us-report",
  letter:
    "If a credit, tenant or background report about me played a part, federal law (15 U.S.C. 1681m) says that you must tell me so, and who supplied it. Please do.",
  gives: "Whether a report about you played a part, and who supplied it. You can then ask for a free copy within 60 days, and dispute what is wrong.",
  source: {
    label: "The CFPB on tenant reports",
    url: "https://www.consumerfinance.gov/ask-cfpb/what-should-i-do-if-my-rental-application-is-denied-because-of-a-tenant-screening-report-en-2105/",
  },
};
const US_INSURANCE: Rule = {
  ...US_REPORT,
  source: { label: "The CFPB on your rights", url: "https://files.consumerfinance.gov/f/201410_cfpb_summary_your-rights-under-fcra.pdf" },
};

/** What holds in every US state. */
const FEDERAL: Record<AboutId, Rule[]> = {
  loan: [US_CREDIT],
  job: [US_JOB],
  home: [US_REPORT],
  insurance: [US_INSURANCE],
  other: [],
};

const FEDERAL_NEXT: Record<AboutId, Rights["next"]> = {
  loan: { id: "loan", text: "You can complain to the federal office for consumer finance.", label: "Complain to the CFPB", url: "https://www.consumerfinance.gov/complaint/" },
  job: {
    id: "job",
    text: "You can take it to the EEOC. You have 180 days from the decision, or 300 where a state or local law covers the same thing.",
    label: "How to file with the EEOC",
    url: "https://www.eeoc.gov/how-file-charge-employment-discrimination",
  },
  home: {
    id: "home",
    text: "You can report it to the federal housing department, within one year.",
    label: "How HUD handles reports",
    url: "https://www.hud.gov/stat/fheo/intake-investigation",
  },
  insurance: null,
  other: null,
};

/** The rights that fit, the strongest first. */
export function rightsFor(place: PlaceId, about: AboutId): Rights {
  const federal = FEDERAL[about];
  switch (place) {
    case "eu":
      return {
        rules: [EU],
        answer: { days: 30, ruled: true },
        next: {
          id: "eu",
          text: "You can complain to the data protection authority where you live or work.",
          label: "Find your authority",
          url: "https://www.edpb.europa.eu/contact/contact-dpas_en",
        },
      };
    case "uk":
      return {
        rules: [UK],
        answer: { days: 30, ruled: true },
        next: { id: "uk", text: "You can complain to the ICO.", label: "How to complain", url: "https://ico.org.uk/for-the-public/how-to-make-a-data-protection-complaint/" },
      };
    case "california":
      // That rule names money, homes, schools, work and health, and not insurance.
      if (about === "insurance") return { rules: federal, answer: { days: 30, ruled: false }, next: null };
      return {
        rules: [...federal, CALIFORNIA],
        answer: about === "loan" ? { days: 30, ruled: true } : { days: 45, ruled: true },
        next: { id: "california", text: "You can complain to California’s privacy agency.", label: "Complain there", url: "https://cppa.ca.gov/webapplications/complaint" },
      };
    case "colorado":
      return {
        rules: [COLORADO, ...federal],
        answer: { days: 30, ruled: about === "loan" },
        next: { id: "colorado", text: "Colorado’s attorney general enforces this.", label: "Their page about it", url: "https://coag.gov/ai/" },
      };
    case "us":
      return { rules: federal, answer: { days: 30, ruled: about === "loan" }, next: FEDERAL_NEXT[about] };
    case "quebec":
      return {
        rules: [QUEBEC],
        answer: { days: 30, ruled: false },
        next: { id: "quebec", text: "You can complain to Quebec’s privacy commission.", label: "Complain there", url: "https://plainte.cai.gouv.qc.ca/default?l=en-us" },
      };
    case "other":
      return { rules: [], answer: { days: 30, ruled: false }, next: null };
  }
}

/** Where a visitor most likely is, from their browser's own clock and language. They can change it, and it is sent nowhere. */
export function likelyPlace(zone: string, language: string): PlaceId {
  if (zone === "Europe/London" || language === "en-GB") return "uk";
  if (/^America\/(Toronto|Montreal)$/.test(zone) && language.startsWith("fr")) return "quebec";
  if (EU_ZONES.test(zone)) return "eu";
  if (language === "en-US") return "us";
  return "other";
}
const EU_ZONES =
  /^(Europe\/(Amsterdam|Athens|Berlin|Bratislava|Brussels|Bucharest|Budapest|Copenhagen|Dublin|Helsinki|Lisbon|Ljubljana|Luxembourg|Madrid|Malta|Paris|Prague|Riga|Rome|Sofia|Stockholm|Tallinn|Vienna|Vilnius|Warsaw|Zagreb)|Asia\/Nicosia|Atlantic\/(Canary|Madeira|Azores))$/;
