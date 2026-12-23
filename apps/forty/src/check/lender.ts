import type { SignedLetter } from "@forty/protocol";

/** Ways the lender can cheat when asked to, so that anyone can watch the check catch it. */
export type Rehearsal = "kinder-ai" | "turned-answer" | "other-people" | "refuse";

/** The lender said no to the question, in its own words. */
export class Refused extends Error {}
/** The lender did not answer. That says nothing about its AI. */
export class Unreachable extends Error {}

/** A proof takes about two seconds. A server that has been asleep needs a few more. */
const PATIENCE_MS = 45_000;

export interface Asked<T> {
  answer: T;
  sentBytes: number;
  receivedBytes: number;
}

/** Sends one question to the lender's server, straight from this browser. */
export async function askLender<T>(origin: string, question: object): Promise<Asked<T>> {
  const body = JSON.stringify(question);
  let response: Response;
  let text: string;
  try {
    // Sent as plain text: the browser then asks once, instead of asking first whether it may ask.
    response = await fetch(`${origin}/api/lender`, { method: "POST", body, signal: AbortSignal.timeout(PATIENCE_MS) });
    text = await response.text();
  } catch {
    throw new Unreachable("The lender did not answer.");
  }
  if (response.status === 403) throw new Refused((JSON.parse(text) as { message: string }).message);
  if (!response.ok) throw new Unreachable("The lender could not answer.");
  return { answer: JSON.parse(text) as T, sentBytes: bytes(body), receivedBytes: bytes(text) };
}

const bytes = (text: string) => new TextEncoder().encode(text).length;

export interface ProvedAnswers {
  answers: string;
  proof: string;
  proveMs: number;
}

export type DecideQuestion = { ask: "decide"; person: string; form: object; ai?: string };
export type ProveQuestion = { ask: "prove"; letter: SignedLetter; versions: number[][]; rehearse?: Rehearsal };
