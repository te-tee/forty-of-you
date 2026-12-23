import type { Form } from "@forty/protocol";

/** An application to start from. Every person here is invented. */
export interface Sample {
  id: string;
  person: string;
  /** Which of the lender's AIs decides: the one it uses now, or the one before. */
  ai: "money-only" | "whole-form";
  form: Form;
}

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

/**
 * Four letters with four different endings. The first two are the same person and the same
 * form, read by two different AIs.
 */
export const SAMPLES: Sample[] = [
  { id: "noor", person: "Noor Lindqvist", ai: "money-only", form: NOOR },
  { id: "noor-before", person: "Noor Lindqvist", ai: "whole-form", form: NOOR },
  {
    id: "sam",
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
];
