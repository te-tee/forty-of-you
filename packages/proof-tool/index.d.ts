/** What the package gives, written out so that it stands alone. tests/proof-tool.test.ts compares it with the code. */

export interface Seal {
  company: string;
  ai: string;
  fingerprint: string;
  letterKey: string;
  lodgedAt: string;
}

export interface Witness {
  name: string;
  /** Its address, without a path. It serves `/seals.json`. */
  origin: string;
}

export interface Options {
  /** Sites to ask which fingerprints they hold. At least two of them must answer. */
  witnesses?: Witness[];
  /** What the witnesses hold, when you have it already. Then nothing is fetched. */
  held?: { name: string; seals: Seal[] }[];
}

export type Answer = "yes" | "no";
export type CheckId = "letter" | "seal" | "about-you" | "proof" | "same-answer";

export interface CheckStep {
  id: CheckId;
  state: "waiting" | "running" | "passed" | "failed";
  label: string;
  detail?: string;
}

export interface Letter {
  id: string;
  company: string;
  person: string;
  decidedAt: string;
  answer: Answer;
  ai: string;
  fingerprint: string;
  form: Record<string, number | boolean | string>;
  row: number[];
}

export interface ProvedVersion {
  changes: { fact: string; label: string; from: string; to: string }[];
  answer: Answer;
}

export type ProofFileReport =
  | { outcome: "holds"; letter: Letter; steps: CheckStep[]; versions: ProvedVersion[] }
  | { outcome: "fails"; letter: Letter; steps: CheckStep[]; failed: CheckId }
  | { outcome: "unreadable" }
  | { outcome: "unreachable" };

export const WITNESSES: Witness[];

/** Checks a proof file, as text or already parsed. */
export function checkProof(file: string | object, options?: Options): Promise<ProofFileReport>;

export interface Claim {
  /** 32 bytes in hex. */
  fingerprint: string;
  /** 81 rows of 28 whole numbers from 0 to 256. */
  rows: number[][];
  answers: boolean[];
  proof: Uint8Array;
}

/** Loads the checker from the bytes of `dist/checker.wasm`. */
export function loadChecker(module: BufferSource | Response): Promise<(claim: Claim) => boolean>;
