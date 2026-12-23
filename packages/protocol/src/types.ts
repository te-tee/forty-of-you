/**
 * The data that passes between the sites and into the screens.
 *
 * Everything a screen shows comes from these types. Text meant for people is already
 * written out here, so a component never has to turn an id into words.
 */

export type Answer = "yes" | "no";

/** The two sets of forty. */
export type SetId = "who" | "ask";

/**
 * A fact on the application form.
 *
 * - `who`: who someone is
 * - `stand-in`: something that can stand in for who they are
 * - `ask`: what they ask for
 * - `money`: their income, debts and payment history
 */
export type FactGroup = "who" | "stand-in" | "ask" | "money";

export interface Fact {
  id: string;
  group: FactGroup;
  /** Such as "Neighbourhood". */
  label: string;
  /** The value as a person would say it, such as "$143,000" or "Harbour side". */
  value: string;
}

/** A signed decision letter from a company. */
export interface Letter {
  version: 1;
  id: string;
  company: { name: string; origin: string };
  /** The person's name on the letter. Every person in the demo is invented. */
  person: string;
  /** ISO date and time. */
  decidedAt: string;
  facts: Fact[];
  answer: Answer;
  /** The sealed fingerprint of the AI that decided. */
  fingerprint: string;
}

/** One thing that is different about a version of you. */
export interface Change {
  fact: string;
  label: string;
  from: string;
  to: string;
}

/** One of the forty. */
export interface Version {
  /** 0 to 39, in reading order. */
  index: number;
  changes: Change[];
  /** The changes in a few words, such as "Woman, 29" or "$20,000 less". */
  title: string;
  answer: Answer;
  /** True when this version got a different answer from yours. */
  different: boolean;
  /** Who this version is, for drawing its face. The same for all forty in the ask set. */
  look: Look;
}

/** What a face may show. Only facts from the form, never a guess. */
export interface Look {
  sex: "woman" | "man";
  origin: string;
  age: number;
}

export interface FortyResult {
  set: SetId;
  /** Always forty. */
  versions: Version[];
  different: number;
  /**
   * - `nothing-changed`: all forty got your answer
   * - `changed`: at least one got a different answer
   */
  outcome: "nothing-changed" | "changed";
  /** The result in one sentence, such as "Who you are changed nothing." */
  headline: string;
  /** For the ask set: the smallest change that would have been a yes, when there is one. */
  nearest: Version | null;
}

/** The five things your browser checks, in this order. */
export type CheckId = "letter" | "seal" | "about-you" | "proof" | "same-answer";

export interface CheckStep {
  id: CheckId;
  state: "waiting" | "running" | "passed" | "failed";
  /** What this step checks, such as "Three other sites hold the same fingerprint". */
  label: string;
  /** What was found, once it is known. */
  detail?: string;
}

/** One message that passed between two sites, for the "what crossed" view. */
export interface Crossing {
  from: string;
  to: string;
  what: string;
  bytes: number;
}

/**
 * How asking a company ended.
 *
 * - `checked`: every check passed, and the forty are real
 * - `caught`: a check failed, so no answer is shown
 * - `refused`: the company would not answer
 * - `unreachable`: a site did not answer, which says nothing about the company's AI
 */
export type Report =
  | {
      outcome: "checked";
      letter: Letter;
      who: FortyResult;
      ask: FortyResult;
      steps: CheckStep[];
      crossings: Crossing[];
      proveMs: number;
      checkMs: number;
    }
  | { outcome: "caught"; letter: Letter; steps: CheckStep[]; failed: CheckId; headline: string }
  | { outcome: "refused"; letter: Letter; steps: CheckStep[]; headline: string }
  | { outcome: "unreachable"; letter: Letter; steps: CheckStep[]; headline: string };

/** Where the visitor is in the journey. */
export type Stage =
  | { at: "letter"; samples: Letter[] }
  | { at: "worry"; letter: Letter }
  | { at: "send"; letter: Letter; set: Record<SetId, Change[][]>; recipients: { name: string; origin: string }[] }
  | { at: "asking"; letter: Letter; steps: CheckStep[] }
  | { at: "result"; report: Report };
