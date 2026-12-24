import { ProofChecker } from "@forty/checker";
import {
  draftVersions,
  NO_WORRY,
  type CheckStep,
  type DraftSet,
  type Letter,
  type Report,
  type SetId,
  type Worry,
} from "@forty/protocol";
import { ABOUT } from "./about.ts";
import { applyTo, askCompany, type Parties } from "./check/ask.ts";
import type { Rehearsal } from "./check/lender.ts";
import { SAMPLES, type Sample } from "./samples.ts";

/** Where the visitor is. The page draws it, and the agents read it. */
export type Journey =
  | { at: "letter"; sample: Sample; letter: Letter | null; problem: string | null }
  | { at: "send"; sample: Sample; letter: Letter; sets: Record<SetId, DraftSet> }
  | ({ at: "asking"; sample: Sample; letter: Letter; sets: Record<SetId, DraftSet>; steps: CheckStep[] } & Asked)
  | ({ at: "result"; sample: Sample; letter: Letter; report: Report; worry: Worry } & Asked);

interface Asked {
  /** Counts how often a company was asked, so that the page knows a new answer from the last one. */
  asked: number;
  /** Straight after another answer, so the page need not tell the whole story again. */
  again: boolean;
  rehearsed: Rehearsal | null;
}

export const PARTIES: Parties = {
  lender: { name: ABOUT.lender.name, origin: ABOUT.lender.page },
  witnesses: ABOUT.witnesses.map(({ name, page }) => ({ name, origin: page })),
};

let journey: Journey = { at: "letter", sample: SAMPLES[0]!, letter: null, problem: null };
const listeners = new Set<() => void>();
let checker: ProofChecker | null = null;

export const currentJourney = () => journey;
export function onJourney(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function go(next: Journey) {
  journey = next;
  for (const listener of listeners) listener();
}

/** Opens one of the sample letters. The lender decides and signs it now. */
export async function openLetter(id: string): Promise<void> {
  const sample = SAMPLES.find((candidate) => candidate.id === id) ?? SAMPLES[0]!;
  const opening: Journey = { at: "letter", sample, letter: null, problem: null };
  go(opening);
  try {
    const letter = await applyTo(PARTIES.lender, sample.person, sample.form, sample.ai);
    // They may have picked another letter meanwhile.
    if (journey === opening) go({ ...opening, letter });
  } catch {
    if (journey === opening) go({ ...opening, problem: `${PARTIES.lender.name} did not answer. Try again in a moment.` });
  }
}

/** Makes the eighty versions, a worry first, and shows them before anything is sent. */
export function prepare(worry: Worry = NO_WORRY): void {
  if (journey.at === "asking" || !journey.letter) return;
  const { sample, letter } = journey;
  checker ??= new ProofChecker();
  go({ at: "send", sample, letter, sets: draftVersions(letter.form, letter.answer, worry) });
}

/** Puts the versions away again. Nothing was sent. */
export function backToLetter(): void {
  if (journey.at === "asking") return;
  const { sample, letter } = journey;
  go({ at: "letter", sample, letter, problem: null });
}

let asked = 0;

/** Sends the versions and checks what comes back. Only ever called by the visitor's own press. */
export async function send(rehearse: Rehearsal | null = null): Promise<void> {
  const again = journey.at === "result";
  if (journey.at === "result") prepare(journey.worry);
  if (journey.at !== "send") return;
  const { sample, letter, sets } = journey;
  checker ??= new ProofChecker();
  asked += 1;
  const question = { asked, again, rehearsed: rehearse };
  go({ at: "asking", sample, letter, sets, steps: [], ...question });
  const report = await askCompany({
    letter,
    sets,
    parties: PARTIES,
    checker,
    onStep: (steps) => go({ at: "asking", sample, letter, sets, steps, ...question }),
    ...(rehearse && { rehearse }),
  }).catch((): Report => {
    // Our own checker failing is not the company's doing, so it must not look like it.
    checker = null;
    const headline = "The check could not run in this browser. This says nothing about the AI.";
    return { outcome: "unreachable", letter, steps: [], headline };
  });
  go({ at: "result", sample, letter, report, worry: sets.who.worry, ...question });
}
