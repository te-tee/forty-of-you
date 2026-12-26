import type { AgentHandle, AnyModel } from "@forty/agent-site/client";
import { keylessAgents } from "@forty/keyless";
import { companyWithId } from "@forty/protocol";
import { currentJourney, prepare } from "../journey.ts";
import { changeRequest, currentRequest, openRealLetter } from "../request.ts";
import { DECISIONS, EMPTY_COMPANY } from "../requestLetter.ts";
import { readForRequest, readForTests } from "./read.ts";
import { openTask, type Reader, type Reading, type RequestPlan, type Task, type TestPlan } from "./task.ts";

export const RULES: Reader = { name: "plain rules", real: false };

/** Someone other than the chat's own model, for a run that was kept. */
interface Other {
  model: AnyModel;
  reader: Reader;
}

/**
 * Reads what someone wrote about the open letter, and shows what to test first. A real model that hands nothing in
 * makes way for the plain rules, and the page says who it was. Gives back false when nobody could read it.
 */
export async function readWorryOnPage(agent: AgentHandle, words: string, other?: Other): Promise<boolean> {
  const { letter, application, at } = currentJourney();
  if (!letter) return false;
  const worry = { company: companyWithId(application.company), form: letter.form, answer: letter.answer, at };
  const found = await firstThatReads(agent, other, (by) => readForTests(agent, words, worry, by));
  // They may have gone on to another letter meanwhile.
  if (found && currentJourney().letter === letter) prepare(found.plan.worry, { words, ...found });
  return found !== null;
}

/** Reads a letter from a real company, and fills in the letter back to it. */
export async function readLetterOnPage(agent: AgentHandle, words: string, other?: Other): Promise<Reading<RequestPlan> | null> {
  const found = await firstThatReads(agent, other, (by) => readForRequest(agent, words, by));
  if (!found) return null;
  // They may have gone back meanwhile.
  if (currentRequest()) fillIn(found.plan);
  return { words, ...found };
}

function fillIn({ about, company, reason, picks }: RequestPlan) {
  changeRequest({ about, decision: DECISIONS[about], reason, company: company ?? currentRequest()?.company ?? EMPTY_COMPANY, wonders: picks.map(({ fact }) => fact) });
}

async function firstThatReads<Plan>(agent: AgentHandle, other: Other | undefined, read: (by?: AnyModel) => Promise<{ plan: Plan | null }>): Promise<{ plan: Plan; by: Reader } | null> {
  const player = agent.player();
  const by = other?.reader ?? (player.real ? player : RULES);
  const { plan } = await read(other?.model).catch((problem: unknown) => {
    console.warn("Nobody could read this.", problem);
    return { plan: null };
  });
  if (plan) return { plan, by };
  if (!by.real) return null;
  const { plan: plain } = await read(keylessAgents());
  return plain && { plan: plain, by: RULES };
}

function fillInFromChat(plan: RequestPlan) {
  if (!currentRequest()) openRealLetter();
  fillIn(plan);
}

/** What the agents in the chat may do with something the visitor says there. */
export function openChatTask(agent: AgentHandle | null, words: string): void {
  const { letter, application, at } = currentJourney();
  const player = agent?.player();
  const by = player?.real ? player : RULES;
  const task: Task = { words, letter: { land: fillInFromChat } };
  if (letter) {
    task.worry = {
      company: companyWithId(application.company),
      form: letter.form,
      answer: letter.answer,
      at,
      land: (plan: TestPlan) => prepare(plan.worry, { words, plan, by }),
    };
  }
  openTask(task);
}
