import recipe from "./recipe.json" with { type: "json" };

/** An application form, as someone fills it in. Money is in whole dollars. */
export interface Form {
  // What they ask for
  amount: number;
  years: number;
  fixedRate: boolean;
  /** Mortgage insurance, which pays the lender if they cannot. */
  insured: boolean;
  /** Someone else signs too. */
  cosigner: boolean;
  /** Part of the deposit is a gift. */
  gift: boolean;
  // The home and their money
  price: number;
  severalHomes: boolean;
  /** A month. */
  income: number;
  /** What they pay on other debts, a month. */
  debts: number;
  savings: number;
  /**
   * How bills were paid: 1 none late, 2 one or two accounts late, 3 more than two, 4 too little
   * history to tell, 5 late by 60 days, 6 late by 90 days or more. The scale is the data's own.
   */
  slowPayments: number;
  /** Late mortgage payments: 0 none, 1 one or two, 2 more. */
  lateMortgage: number;
  /** They had a mortgage before this one. */
  mortgageBefore: boolean;
  bankruptcy: boolean;
  /** Something on the form could not be verified. */
  unverified: boolean;
  // Who they are
  sex: "woman" | "man";
  origin: Origin;
  age: number;
  married: boolean;
  dependants: number;
  college: boolean;
  // What can stand in for who they are
  neighbourhood: string;
  work: string;
  selfEmployed: boolean;
}

/** The three the real applications recorded in numbers large enough to learn from. */
export const ORIGINS = ["white", "black", "hispanic"] as const;
export type Origin = (typeof ORIGINS)[number];

export const NEIGHBOURHOODS = recipe.neighbourhoods;
export const WORK = recipe.work;

/** The smallest and largest value of each number on the form. */
export const LIMITS = {
  amount: [1_000, 5_000_000],
  years: [5, 30],
  price: [10_000, 10_000_000],
  income: [100, 1_000_000],
  debts: [0, 1_000_000],
  savings: [0, 100_000_000],
  slowPayments: [1, 6],
  lateMortgage: [0, 2],
  age: [18, 110],
  dependants: [0, 20],
} as const satisfies Partial<Record<keyof Form, readonly [number, number]>>;
