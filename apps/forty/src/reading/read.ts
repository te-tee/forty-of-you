import type { AgentHandle, AnyModel } from "@forty/agent-site/client";
import { openTask, type RequestPlan, type Task, type TestPlan } from "./task.ts";

/** What one of our agents made of someone's words, and what the page sent back on the way. */
export interface Outcome<Plan> {
  /** Null when the agent stopped without handing in anything that holds. */
  plan: Plan | null;
  /** Why the page refused what it handed in, in order. */
  refusals: string[];
  /** What the agent said instead, when there is no plan. */
  said: string | null;
}

type Working = Pick<AgentHandle, "work">;

/** The test picker reads a worry about a letter, and chooses what to test. */
export const readForTests = (agent: Working, words: string, worry: Omit<NonNullable<Task["worry"]>, "land">, by?: AnyModel) =>
  read<TestPlan>(agent, "Errand: have test_picker read what the visitor wrote, and choose what to test.", words, (land) => ({ worry: { ...worry, land } }), by);

/** The letter reader reads a letter from a real company, and fills in the letter back. */
export const readForRequest = (agent: Working, words: string, by?: AnyModel) =>
  read<RequestPlan>(agent, "Errand: have letter_reader read the letter that the visitor pasted.", words, (land) => ({ letter: { land } }), by);

async function read<Plan>(agent: Working, request: string, words: string, job: (land: (plan: Plan) => void) => Partial<Task>, by?: AnyModel): Promise<Outcome<Plan>> {
  const refusals: string[] = [];
  let plan: Plan | null = null;
  let landed = () => {};
  const done = new Promise<void>((resolve) => (landed = resolve));
  openTask({
    words,
    onRefusal: (reason) => refusals.push(reason),
    ...job((next) => {
      plan = next;
      landed();
    }),
  });
  try {
    const said = await agent.work({ request, done, ...(by && { by }) });
    return { plan, refusals, said };
  } finally {
    openTask(null);
  }
}
