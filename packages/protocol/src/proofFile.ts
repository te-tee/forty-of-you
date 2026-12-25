import { companyCalled } from "./companies.ts";
import { inWords, problemsOn, type Company, type Form } from "./company.ts";
import { answersIn, ENOUGH_WITNESSES, keyThatSigned, rowRead, sealedBefore, type Held } from "./evidence.ts";
import { fromBase64Url, readLetter } from "./letter.ts";
import { encode } from "./recipe.ts";
import type { Answer, Change, CheckId, CheckStep, Letter, SignedLetter } from "./types.ts";

/**
 * Everything someone needs to check a company's answers for themselves: the letter it signed, what
 * was different in each of the eighty versions, and the answers with their one proof.
 *
 * It holds no secret of the company. It does hold the form of the person the letter is about.
 */
export interface ProofFile {
  kind: "forty-of-you-proof";
  version: 1;
  letter: SignedLetter;
  /** Only what was different from the form on the letter, such as `{ "name": "emily" }`. */
  versions: Form[];
  /** The letter's own answer first: "1" for a yes, "0" for a no. */
  answers: string;
  /** Base64url. */
  proof: string;
}

const VERSIONS = 80;
/** A real one is about 15 KB. */
const LARGEST = 200_000;

/** Puts a proof file together from what a company answered. */
export function proofFileOf(letter: Letter, forms: Form[], { answers, proof }: Pick<ProofFile, "answers" | "proof">): ProofFile {
  const versions = forms.map((form) => Object.fromEntries(Object.entries(form).filter(([id, value]) => letter.form[id] !== value)));
  return { kind: "forty-of-you-proof", version: 1, letter: letter.signed, versions, answers, proof };
}

/** What the file claims about one version, once it is checked. */
export interface ProvedVersion {
  changes: Change[];
  answer: Answer;
}

export type ProofFileReport =
  | { outcome: "holds"; letter: Letter; steps: CheckStep[]; versions: ProvedVersion[] }
  | { outcome: "fails"; letter: Letter; steps: CheckStep[]; failed: CheckId }
  /** Not a proof file, or one from a company this page does not know. */
  | { outcome: "unreadable" }
  /** Too few witnesses answered, which says nothing about the file. */
  | { outcome: "unreachable" };

export interface Checking {
  /** What each witness that answered holds, about any company. */
  held: Held[];
  /** Checks the one proof for all 81 rows. */
  proofHolds(claim: { fingerprint: string; rows: number[][]; answers: boolean[]; proof: Uint8Array }): Promise<boolean>;
}

/**
 * Checks a proof file from nothing but the file, the public form of the company, and what the witnesses hold.
 * Who made the file does not matter: a changed letter, version, answer or proof fails.
 */
export async function checkProofFile(text: string, { held, proofHolds }: Checking): Promise<ProofFileReport> {
  const read = readProofFile(text);
  if (!read) return { outcome: "unreadable" };
  const { file, letter, company } = read;
  if (held.length < ENOUGH_WITNESSES) return { outcome: "unreachable" };

  const steps: CheckStep[] = [
    { id: "letter", state: "waiting", label: `${company.name} signed this letter` },
    { id: "seal", state: "waiting", label: "Other sites hold the fingerprint of the AI that wrote it" },
    { id: "about-you", state: "waiting", label: "The AI read the form as it stands on the letter" },
    { id: "proof", state: "waiting", label: "Every answer comes from that same AI" },
    { id: "same-answer", state: "waiting", label: "It gives the answer in the letter" },
  ];
  const mark = (id: CheckId, state: "passed" | "failed", detail: string) => {
    Object.assign(steps.find((step) => step.id === id)!, { state, detail });
  };
  const fails = (failed: CheckId, detail: string): ProofFileReport => {
    mark(failed, "failed", detail);
    return { outcome: "fails", letter, steps, failed };
  };

  const theirs = held.map(({ name, seals }) => ({ name, seals: seals.filter((seal) => seal.company === company.name) }));
  const key = await keyThatSigned(theirs, letter);
  if (!key) return fails("letter", "The signature does not match, so the letter was changed or is not theirs.");
  mark("letter", "passed", "The signature is real, and nothing in the letter was changed.");

  const sealed = sealedBefore(theirs, letter, key);
  if (sealed.problem === "not-held") return fails("seal", `${sealed.without} does not hold this fingerprint.`);
  if (sealed.problem === "too-late") return fails("seal", "It was sealed after the letter was written.");
  mark("seal", "passed", `${sealed.names.join(", ")}: held since before the letter.`);

  const own = rowRead(letter);
  if (!own) return fails("about-you", "The numbers the AI read are not this form.");
  mark("about-you", "passed", `All ${own.length} numbers match the public recipe.`);

  const forms = file.versions.map((different) => ({ ...letter.form, ...different }));
  const answers = answersIn(file.answers)!;
  const claim = { fingerprint: letter.fingerprint, rows: [own, ...forms.map((form) => encode(company, form))], answers, proof: fromBase64Url(file.proof) };
  if (!(await proofHolds(claim))) return fails("proof", "The proof does not fit these answers, this AI and these versions.");
  mark("proof", "passed", "One proof covers all 81 answers.");

  const [yours, ...others] = answers.map((yes): Answer => (yes ? "yes" : "no"));
  if (yours !== letter.answer) return fails("same-answer", "The letter does not say what the AI answered.");
  mark("same-answer", "passed", `A ${yours}, the same as the letter.`);

  const versions = forms.map((form, index) => ({ changes: changesIn(company, letter.form, form), answer: others[index]! }));
  return { outcome: "holds", letter, steps, versions };
}

/** Reads a file from anywhere, so nothing in it is taken for granted. */
function readProofFile(text: string): { file: ProofFile; letter: Letter; company: Company } | null {
  if (text.length > LARGEST) return null;
  try {
    const file = JSON.parse(text) as ProofFile;
    if (file.kind !== "forty-of-you-proof" || file.version !== 1) return null;
    if (!Array.isArray(file.versions) || file.versions.length !== VERSIONS || !answersIn(file.answers)) return null;
    fromBase64Url(file.proof);
    const letter = readLetter(file.letter);
    const company = companyCalled(letter.company);
    if (!Array.isArray(letter.row) || Object.keys(problemsOn(company, letter.form)).length) return null;
    // An amount in a version may be larger than the form allows, so only its kind counts.
    const fits = (different: Form) =>
      Object.entries(different).every(([id, value]) => {
        const field = company.fields.find((one) => one.id === id);
        if (field?.kind === "number") return Number.isSafeInteger(value) && Number(value) >= 0;
        if (field?.kind === "choice") return field.options.some((option) => option.id === value);
        return field !== undefined && typeof value === "boolean";
      });
    if (!file.versions.every(fits)) return null;
    return { file, letter, company };
  } catch {
    return null;
  }
}

function changesIn(company: Company, before: Form, after: Form): Change[] {
  return company.fields
    .filter(({ id }) => before[id] !== after[id])
    .map((field) => ({ fact: field.id, label: field.label, from: inWords(field, before[field.id]), to: inWords(field, after[field.id]) }));
}
