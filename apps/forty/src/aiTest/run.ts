import type { AgentHandle, AnyModel } from "@forty/agent-site/client";
import { Recorder, type RecordedStep } from "@forty/on-device";
import { companyWithId } from "@forty/protocol";
import { SAMPLES } from "../applications.ts";
import { readForRequest, readForTests } from "../reading/read.ts";
import type { RequestPlan, TestPlan } from "../reading/task.ts";
import type { Choice } from "./judge.ts";
import { QUESTIONS, ROUNDS, type Question } from "./questions.ts";

/** One question, asked once. Nothing is left out of it, however it went. */
export interface Run {
  question: string;
  /** From 1. */
  round: number;
  at: string;
  ms: number;
  /** Everything the model chose and said on the way. */
  steps: RecordedStep[];
  /** What the page's own checks sent back to it. */
  refusals: string[];
  /** What it handed in, or null when nothing it handed in held. */
  choice: Choice | null;
  /** Why it ended without one. */
  problem?: string;
}

/** The one file that a test leaves behind. */
export interface TestFile {
  kind: "forty-of-you-ai-test";
  version: 1;
  /** Which questions and answers it was held against. */
  questions: string;
  model: string;
  browser: string;
  startedAt: string;
  /** Null while it has not come to its end. */
  endedAt: string | null;
  rounds: number;
  runs: Run[];
}

type Working = Pick<AgentHandle, "work">;

/** Hands one question to the agents, played by `model`, on the way every visitor's words take. */
export async function askOnce(agent: Working, question: Question, model: AnyModel): Promise<Omit<Run, "question" | "round" | "at" | "ms" | "steps">> {
  const { words, about } = question;
  if (about === "pasted") {
    const { plan, refusals, said } = await readForRequest(agent, words, model);
    return { refusals, choice: plan && ofLetter(plan), ...(!plan && { problem: ended(said) }) };
  }
  const { company, form } = SAMPLES.find(({ id }) => id === about)!;
  const { plan, refusals, said } = await readForTests(agent, words, { company: companyWithId(company), form, answer: "no", at: "letter" }, model);
  return { refusals, choice: plan && ofTests(plan), ...(!plan && { problem: ended(said) }) };
}

const ended = (said: string | null) => `It stopped without handing anything in${said ? `, and said: ${said.slice(0, 300)}` : ""}.`;
const ofTests = ({ worry, picks, left }: TestPlan): Choice => ({ picks: picks.map(short), wish: worry.wish, left });
const ofLetter = ({ about, company, reason, picks }: RequestPlan): Choice => ({ about, company, reason, picks: picks.map(short) });
const short = ({ fact, quote, why, instead }: Choice["picks"][number]) => ({ fact, quote, why, ...(instead && { instead }) });

/** A new file, before the first question. */
export async function newTest(model: string, browser: string): Promise<TestFile> {
  return { kind: "forty-of-you-ai-test", version: 1, questions: await fingerprintOf(), model, browser, startedAt: new Date().toISOString(), endedAt: null, rounds: ROUNDS, runs: [] };
}

/** Changes whenever a question or its answer does, so that no file is held against other questions than its own. */
export async function fingerprintOf(questions: Question[] = QUESTIONS): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(questions)));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export const LENGTH = QUESTIONS.length * ROUNDS;

/** Which question comes next. Every question is asked once before any is asked again, so a test that stops early is still even. */
export function nextIn({ runs }: TestFile): { question: Question; round: number } | null {
  if (runs.length >= LENGTH) return null;
  return { question: QUESTIONS[runs.length % QUESTIONS.length]!, round: Math.floor(runs.length / QUESTIONS.length) + 1 };
}

const BROKE = "It broke off: ";
/** Three breaks in a row are the browser's trouble, not the model's. The test stops there, and the runs stay in the file. */
export const brokeDown = ({ runs }: TestFile) => runs.length > 2 && runs.slice(-3).every(({ problem }) => problem?.startsWith(BROKE));

/** Goes on with a test until its end, or until `signal` stops it. `onRun` gets the file after every question. */
export async function goOn(file: TestFile, agent: Working, model: AnyModel, options: { signal: AbortSignal; onRun(file: TestFile): void }): Promise<TestFile> {
  let now = file;
  for (let next = nextIn(now); next && !options.signal.aborted; next = nextIn(now)) {
    const { question, round } = next;
    const at = new Date().toISOString();
    const start = performance.now();
    const recorder = new Recorder();
    const outcome = await askOnce(agent, question, recorder.watch(model)).catch((problem: unknown) => ({
      refusals: [],
      choice: null,
      problem: `${BROKE}${problem instanceof Error ? problem.message : String(problem)}`.slice(0, 400),
    }));
    // Stopped by the visitor in the middle of a question, which says nothing about the model.
    if (options.signal.aborted) break;
    const run: Run = { question: question.id, round, at, ms: Math.round(performance.now() - start), steps: recorder.steps, ...outcome };
    now = { ...now, model: recorder.model || now.model, runs: [...now.runs, run] };
    if (now.runs.length >= LENGTH) now = { ...now, endedAt: new Date().toISOString() };
    options.onRun(now);
    if (brokeDown(now)) break;
  }
  return now;
}
