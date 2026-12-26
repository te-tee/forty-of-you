import type { SignedLetter } from "@forty/protocol";

/** Ways a company can cheat when asked to, so that anyone can watch the check catch it. */
export type Rehearsal = "kinder-ai" | "turned-answer" | "other-people" | "refuse";

/** The company said no to the question, in its own words. */
export class Refused extends Error {}
/** This letter has had all of its questions for a day. That says nothing about the AI either. */
export class AskedOften extends Error {}
/** The company did not answer. That says nothing about its AI. */
export class Unreachable extends Error {}

/** A proof takes about two seconds. A server that has been asleep needs a few more. */
const PATIENCE_MS = 45_000;

export interface Asked<T> {
  answer: T;
  sentBytes: number;
  receivedBytes: number;
}

/** Sends one question to a company's server, straight from this browser. */
export async function post<T>(origin: string, question: object): Promise<Asked<T>> {
  const body = JSON.stringify(question);
  let response: Response;
  let text: string;
  try {
    // Sent as plain text: the browser then asks once, instead of asking first whether it may ask.
    response = await fetch(`${origin}/api/ask`, { method: "POST", body, signal: AbortSignal.timeout(PATIENCE_MS) });
    text = await response.text();
  } catch {
    throw new Unreachable("The company did not answer.");
  }
  return { answer: answerFrom<T>(response.status, text), sentBytes: bytes(body), receivedBytes: bytes(text) };
}

/** Reads what a company's server said, whoever brought it. */
export function answerFrom<T>(status: number, text: string): T {
  const said = () => (JSON.parse(text) as { message: string }).message;
  if (status === 403) throw new Refused(said());
  if (status === 429) throw new AskedOften(said());
  if (status < 200 || status > 299) throw new Unreachable("The company could not answer.");
  return JSON.parse(text) as T;
}

export const bytes = (text: string) => new TextEncoder().encode(text).length;

export interface ProvedAnswers {
  answers: string;
  proof: string;
  proveMs: number;
}

export type DecideQuestion = { ask: "decide"; person: string; form: object; ai?: string };
export type ProveQuestion = { ask: "prove"; letter: SignedLetter; versions: number[][]; rehearse?: Rehearsal };
