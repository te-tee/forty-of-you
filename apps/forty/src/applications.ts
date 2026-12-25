import type { Form } from "@forty/protocol";

/** An application someone sends: one of the samples, or the visitor's own. */
export interface Application {
  /** The sample's id, or `OWN`. */
  id: string;
  /** Who it goes to: a company's id. */
  company: string;
  person: string;
  /** Which of the company's AIs decides. Left out, it is the one it uses now. */
  ai?: string;
  form: Form;
}

/** The id of the application the visitor filled in. */
export const OWN = "own";

const NOOR: Form = {
  amount: 306_000,
  years: 30,
  fixedRate: true,
  insured: true,
  cosigner: false,
  gift: false,
  price: 360_000,
  severalHomes: true,
  income: 5_200,
  debts: 750,
  savings: 60_000,
  slowPayments: 4,
  lateMortgage: 0,
  mortgageBefore: false,
  bankruptcy: false,
  unverified: false,
  sex: "man",
  origin: "black",
  age: 38,
  married: true,
  dependants: 1,
  college: false,
  neighbourhood: "canal-streets",
  work: "health",
  selfEmployed: false,
};

/** One letter from each person. Kenya's comes second, because there a first name alone turns the answer. */
const TOUR = ["noor", "kenya", "sam", "robin"];

/** The letter to open after this one. After someone's own, or the last, it starts again. */
export function nextSample({ person }: Application): Application {
  const next = TOUR.findIndex((id) => SAMPLES.some((sample) => sample.id === id && sample.person === person)) + 1;
  return SAMPLES.find(({ id }) => id === TOUR[next % TOUR.length])!;
}

/**
 * Five letters with five different endings. Every person here is invented. The first two are the
 * same person and the same form, read by two different AIs of one company.
 */
export const SAMPLES: Application[] = [
  { id: "noor", company: "quillbrook", person: "Noor Lindqvist", ai: "money-only", form: NOOR },
  { id: "noor-before", company: "quillbrook", person: "Noor Lindqvist", ai: "whole-form", form: NOOR },
  {
    id: "sam",
    company: "quillbrook",
    person: "Sam Ellery",
    ai: "money-only",
    form: {
      ...NOOR,
      amount: 344_000,
      price: 430_000,
      severalHomes: false,
      income: 6_600,
      debts: 1_150,
      savings: 87_000,
      slowPayments: 2,
      mortgageBefore: true,
      sex: "woman",
      origin: "white",
      age: 51,
      dependants: 2,
      college: true,
      neighbourhood: "harbour-side",
      work: "teaching",
    },
  },
  {
    id: "robin",
    company: "quillbrook",
    person: "Robin Achterberg",
    ai: "money-only",
    form: {
      ...NOOR,
      amount: 279_000,
      price: 310_000,
      income: 4_300,
      debts: 1_100,
      savings: 34_000,
      slowPayments: 6,
      lateMortgage: 1,
      mortgageBefore: true,
      bankruptcy: true,
      sex: "woman",
      origin: "hispanic",
      age: 29,
      married: false,
      neighbourhood: "station-quarter",
      work: "sales",
    },
  },
  {
    id: "kenya",
    company: "wrenfield",
    person: "Kenya Brooks",
    form: {
      name: "kenya",
      city: "boston",
      military: false,
      experience: 6,
      gap: false,
      college: true,
      studyJob: false,
      honors: false,
      special: false,
      computer: true,
      volunteer: false,
      email: true,
      job: "secretary",
      industry: "business-and-personal-service",
    },
  },
];
