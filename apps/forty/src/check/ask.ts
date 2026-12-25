import type { ProofChecker } from "@forty/checker";
import {
  companyCalled,
  encode,
  fromBase64Url,
  readLetter,
  resultOf,
  signedBy,
  type Answer,
  type CheckId,
  type CheckStep,
  type Crossing,
  type DraftSet,
  type Form,
  type Letter,
  type Report,
  type Seal,
  type SetId,
  type SignedLetter,
} from "@forty/protocol";
import {
  AskedOften,
  post,
  Refused,
  Unreachable,
  type DecideQuestion,
  type ProvedAnswers,
  type ProveQuestion,
  type Rehearsal,
} from "./company.ts";
import { directly, type Asker } from "./asker.ts";

export interface Place {
  name: string;
  origin: string;
}

/** Everyone the check talks to. */
export interface Parties {
  company: Place;
  witnesses: Place[];
}

/** Sends an application to a company and gives back its signed letter. */
export async function applyTo(company: Place, person: string, form: Form, ai?: string): Promise<Letter> {
  const question: DecideQuestion = { ask: "decide", person, form, ...(ai && { ai }) };
  const { answer } = await post<{ letter: SignedLetter }>(company.origin, question);
  return readLetter(answer.letter);
}

/** With fewer witnesses than this, a company could be vouching for itself. */
const ENOUGH_WITNESSES = 2;

/**
 * Asks the company's AI about the eighty versions, and checks everything that comes back.
 *
 * Nothing is sent to the company until its own signature on the letter has been checked.
 * No answer is returned unless all five checks passed.
 */
export async function askCompany(options: {
  letter: Letter;
  sets: Record<SetId, DraftSet>;
  parties: Parties;
  checker: Pick<ProofChecker, "check">;
  onStep?: (steps: CheckStep[]) => void;
  rehearse?: Rehearsal;
  /** Who asks the other sites. Whoever it is, this function checks everything that comes back. */
  asker?: Asker;
}): Promise<Report> {
  const { letter, sets, parties, checker, onStep, rehearse, asker = directly } = options;
  const company = letter.company;
  const file = companyCalled(company);
  const crossings: Crossing[] = [];

  let steps: CheckStep[] = [
    { id: "letter", state: "waiting", label: `${company} signed this letter` },
    { id: "seal", state: "waiting", label: "Three other sites hold the fingerprint of the AI that wrote it" },
    { id: "about-you", state: "waiting", label: "The AI read your form as you filled it in" },
    { id: "proof", state: "waiting", label: "Every answer comes from that same AI" },
    { id: "same-answer", state: "waiting", label: "It still gives you the answer in your letter" },
  ];
  const mark = (id: CheckId, state: CheckStep["state"], detail?: string) => {
    steps = steps.map((step) => (step.id === id ? { ...step, state, ...(detail && { detail }) } : step));
    onStep?.(steps);
  };
  const caught = (id: CheckId, detail: string, headline: string): Report => {
    mark(id, "failed", detail);
    return { outcome: "caught", letter, steps, failed: id, headline };
  };

  // 1 and 2. The witnesses know the company's signing key and its sealed AIs.
  mark("letter", "running");
  const held = await asker.seals(parties.witnesses, parties.company);
  const lists = held.flatMap((seals, index) => {
    if (!seals) return [];
    const { name } = parties.witnesses[index]!;
    crossings.push({ from: name, to: "Your browser", what: "The fingerprints it holds", bytes: size(seals) });
    return [{ name, seals: seals.filter((seal) => seal.company === company) }];
  });
  if (lists.length < ENOUGH_WITNESSES) {
    mark("letter", "waiting");
    return {
      outcome: "unreachable",
      letter,
      steps,
      headline: "Too few of the sites that hold the fingerprint answered. This says nothing about the AI.",
    };
  }
  const keys = new Set(lists.flatMap(({ seals }) => seals.map(({ letterKey }) => letterKey)));
  const signatures = await Promise.all([...keys].map((key) => signedBy(key, letter.signed)));
  const signingKey = [...keys][signatures.indexOf(true)];
  if (!signingKey) {
    return caught("letter", "The signature does not match.", `This letter was not signed by ${company}, or it was changed.`);
  }
  mark("letter", "passed", "The signature is real, and nothing in the letter was changed.");

  mark("seal", "running");
  const matching = lists.flatMap(({ name, seals }) => {
    const seal = seals.find(({ fingerprint, letterKey }) => fingerprint === letter.fingerprint && letterKey === signingKey);
    return seal ? [{ name, seal }] : [];
  });
  if (matching.length < lists.length) {
    const without = lists.find(({ name }) => !matching.some((match) => match.name === name))!;
    return caught(
      "seal",
      `${without.name} does not hold this fingerprint.`,
      `The AI on this letter is not one ${company} sealed.`,
    );
  }
  const newest = matching.reduce<Seal>((late, { seal }) => (seal.lodgedAt > late.lodgedAt ? seal : late), matching[0]!.seal);
  if (Date.parse(newest.lodgedAt) > Date.parse(letter.decidedAt)) {
    return caught("seal", "It was sealed after your letter was written.", `${company} sealed this AI only after it decided.`);
  }
  const silent = parties.witnesses.length - lists.length;
  mark(
    "seal",
    "passed",
    `${matching.map(({ name }) => name).join(", ")}: held since ${day(newest.lodgedAt)}.${silent ? " One did not answer." : ""}`,
  );

  // 3. Our own reading of the form against the company's.
  mark("about-you", "running");
  const own = encode(file, letter.form);
  if (own.length !== letter.row.length || own.some((fact, index) => fact !== letter.row[index])) {
    return caught("about-you", "The numbers the AI read are not your form.", `${company}'s AI did not read your form as it is.`);
  }
  mark("about-you", "passed", `All ${own.length} numbers match the public recipe.`);

  // 4. The answers and their proof.
  mark("proof", "running");
  const drafts = [...sets.who.drafts, ...sets.ask.drafts];
  const versions = drafts.map(({ row }) => row);
  let proved: ProvedAnswers;
  try {
    const question: ProveQuestion = { ask: "prove", letter: letter.signed, versions, ...(rehearse && { rehearse }) };
    const { answer, sentBytes, receivedBytes } = await asker.prove(parties.company, letter.id, question);
    proved = answer;
    crossings.push(
      { from: "Your browser", to: company, what: "Your letter and 80 versions of you, as numbers", bytes: sentBytes },
      { from: company, to: "Your browser", what: "81 answers and one proof", bytes: receivedBytes },
    );
  } catch (problem) {
    mark("proof", "waiting");
    if (problem instanceof Refused) {
      return { outcome: "refused", letter, steps, headline: `${company} would not answer.` };
    }
    if (problem instanceof AskedOften) return { outcome: "unreachable", letter, steps, headline: problem.message };
    if (!(problem instanceof Unreachable)) throw problem;
    return {
      outcome: "unreachable",
      letter,
      steps,
      headline: `${company} did not answer just now. This says nothing about its AI.`,
    };
  }

  const verdict = await verify(checker, letter, own, versions, proved);
  if (!verdict.holds) {
    return caught(
      "proof",
      "The proof does not fit these answers, this AI and these versions.",
      "These answers do not come from the AI that wrote your letter.",
    );
  }
  mark("proof", "passed", `One proof covers all 81 answers. Your browser checked it in ${Math.round(verdict.ms)} ms.`);

  // 5. The first of the 81 is you.
  const [yours, ...theirs] = [...proved.answers].map((answer): Answer => (answer === "1" ? "yes" : "no"));
  if (yours !== letter.answer) {
    return caught("same-answer", "It gives another answer now.", "The letter does not say what the AI answered.");
  }
  mark("same-answer", "passed", `Still a ${yours}, the same as your letter.`);

  return {
    outcome: "checked",
    letter,
    who: resultOf(file, sets.who, yours, theirs.slice(0, 40)),
    ask: resultOf(file, sets.ask, yours, theirs.slice(40)),
    steps,
    crossings,
    proveMs: proved.proveMs,
    checkMs: verdict.ms,
  };
}

async function verify(
  checker: Pick<ProofChecker, "check">,
  letter: Letter,
  own: number[],
  versions: number[][],
  { answers, proof }: ProvedAnswers,
) {
  let bytes: Uint8Array;
  try {
    bytes = fromBase64Url(proof);
  } catch {
    return { holds: false, ms: 0 };
  }
  if (!/^[01]{81}$/.test(answers)) return { holds: false, ms: 0 };
  return checker.check({
    fingerprint: letter.fingerprint,
    rows: [own, ...versions],
    answers: [...answers].map((answer) => answer === "1"),
    proof: bytes,
  });
}

const size = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length;

const day = (at: string) => new Date(at).toLocaleDateString("en-GB", { dateStyle: "long", timeZone: "UTC" });
