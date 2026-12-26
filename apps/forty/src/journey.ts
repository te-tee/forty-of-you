import { ProofChecker } from "@forty/checker";
import {
  companyWithId,
  draftVersions,
  NO_WORRY,
  problemsOn,
  type CheckStep,
  type Company,
  type DraftSet,
  type Form,
  type Letter,
  type Report,
  type SetId,
  type Worry,
} from "@forty/protocol";
import { ABOUT } from "./about.ts";
import { OWN, SAMPLES, type Application } from "./applications.ts";
import type { AgentHandle } from "@forty/agent-site/client";
import { applyTo, askCompany, type Parties } from "./check/ask.ts";
import { throughAgents, type Said } from "./check/asker.ts";
import type { Rehearsal } from "./check/company.ts";
import type { Reading, TestPlan } from "./reading/task.ts";

/** Where the visitor is. The page draws it, and the agents read it. `application` is what the letter answers. */
export type Journey =
  | { at: "letter"; application: Application; letter: Letter | null; problem: string | null }
  | { at: "send"; application: Application; letter: Letter; sets: Record<SetId, DraftSet>; reading: Reading<TestPlan> | null }
  | ({ at: "asking"; application: Application; letter: Letter; sets: Record<SetId, DraftSet>; steps: CheckStep[] } & Asked)
  | ({ at: "result"; application: Application; letter: Letter; report: Report; worry: Worry } & Asked);

interface Asked {
  /** Counts how often a company was asked, so that the page knows a new answer from the last one. */
  asked: number;
  /** Straight after another answer, so the page need not tell the whole story again. */
  again: boolean;
  rehearsed: Rehearsal | null;
  /** What the other sites' agents said when ours asked them. Empty when the page had to ask by itself. */
  said: Said[];
}

/** Everyone the check talks to about an application. */
export function partiesFor({ company }: Application): Parties {
  const { name, page } = ABOUT.companies.find(({ id }) => id === company)!;
  return {
    company: { name, origin: page },
    witnesses: ABOUT.witnesses.map((witness) => ({ name: witness.name, origin: witness.page })),
  };
}

let journey: Journey = { at: "letter", application: SAMPLES[0]!, letter: null, problem: null };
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

/** Opens one of the sample letters. The company decides and signs it now. */
export function openLetter(id: string): Promise<void> {
  return apply(SAMPLES.find((sample) => sample.id === id) ?? SAMPLES[0]!);
}

/** Where a visitor's own form starts: a sample filled in, so that they can change only what matters. */
export function startingForm(company: Company): Form {
  return { ...SAMPLES.find((sample) => sample.company === company.id)!.form };
}

/** The problem of a missing name comes under this id, beside those of the form's own questions. */
export const PERSON = "person";
/** As long as a company's server takes. */
const LONGEST_NAME = 60;

/**
 * Sends the visitor's own form, and opens the letter that comes back. Returns what is wrong
 * with the form, by question. When anything is, nothing is sent.
 */
export async function openOwn(company: string, person: string, form: Form): Promise<Record<string, string>> {
  const name = person.trim();
  const problems = problemsOn(companyWithId(company), form);
  if (!name) problems[PERSON] = "Enter a name for the letter. It can be made up.";
  else if ([...name].length > LONGEST_NAME) problems[PERSON] = `Use at most ${LONGEST_NAME} letters.`;
  if (!Object.keys(problems).length) await apply({ id: OWN, company, person: name, form });
  return problems;
}

/** Sends the application once more, for when it did not answer. */
export const openAgain = () => apply(journey.application);

async function apply(next: Application): Promise<void> {
  const opening: Journey = { at: "letter", application: next, letter: null, problem: null };
  go(opening);
  const { company } = partiesFor(next);
  try {
    const letter = await applyTo(company, next.person, next.form, next.ai);
    // They may have picked another letter meanwhile.
    if (journey === opening) go({ ...opening, letter });
  } catch {
    if (journey === opening) go({ ...opening, problem: `${company.name} did not answer. Try again in a moment.` });
  }
}

/** Makes the eighty versions, a worry first, and shows them before anything is sent. `reading` says who chose them. */
export function prepare(worry: Worry = NO_WORRY, reading: Reading<TestPlan> | null = null): void {
  if (journey.at === "asking" || !journey.letter) return;
  const { letter } = journey;
  checker ??= new ProofChecker();
  const sets = draftVersions(companyWithId(journey.application.company), letter.form, letter.answer, worry);
  go({ at: "send", application: journey.application, letter, sets, reading });
}

/** Puts the versions away again. Nothing was sent. */
export function backToLetter(): void {
  if (journey.at === "asking") return;
  const { application, letter } = journey;
  go({ at: "letter", application, letter, problem: null });
}

let asked = 0;

/** The agents, once they are there. On a slow connection they come a little after the page. */
let agentsAreHere: (agent: AgentHandle) => void;
const agents = new Promise<AgentHandle>((resolve) => (agentsAreHere = resolve));
export { agentsAreHere };
const AGENTS_COME_WITHIN = 4_000;

/** Sends the versions and checks what comes back. Only ever called by the visitor's own press. */
export async function send(rehearse: Rehearsal | null = null): Promise<void> {
  const again = journey.at === "result";
  if (journey.at === "result") prepare(journey.worry);
  if (journey.at !== "send") return;
  const { application, letter, sets } = journey;
  checker ??= new ProofChecker();
  asked += 1;
  const question = { asked, again, rehearsed: rehearse };
  let steps: CheckStep[] = [];
  let said: Said[] = [];
  const show = () => go({ at: "asking", application, letter, sets, steps, said, ...question });
  show();
  const nobody = new Promise<null>((resolve) => setTimeout(resolve, AGENTS_COME_WITHIN, null));
  const ours = await Promise.race([agents, nobody]);
  const report = await askCompany({
    letter,
    sets,
    parties: partiesFor(application),
    checker,
    onStep: (next) => {
      steps = next;
      show();
    },
    ...(ours && {
      asker: throughAgents(ours, (next) => {
        said = next;
        show();
      }),
    }),
    ...(rehearse && { rehearse }),
  }).catch((): Report => {
    // Our own checker failing is not the company's doing, so it must not look like it.
    checker = null;
    const headline = "The check could not run in this browser. This says nothing about the AI.";
    return { outcome: "unreachable", letter, steps: [], headline };
  });
  go({ at: "result", application, letter, report, worry: sets.who.worry, said, ...question });
}
