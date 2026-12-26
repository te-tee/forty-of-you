import type { Answer, Company, Form, Worry } from "@forty/protocol";
import type { AboutId } from "../rights.ts";

/** One thing the agent chose to test, and the visitor's own words that it rests on. */
export interface Pick {
  /** The id of a fact. */
  fact: string;
  /** The fact in words, such as "First name". */
  label: string;
  /** What to ask for instead, in words, when it is something they asked for. */
  instead?: string;
  /** Copied from what the visitor wrote. The page checks that it is there. */
  quote: string;
  /** Why it is worth testing, in the agent's words. */
  why: string;
}

/** Something they wrote that cannot be tested here. */
export interface Left {
  quote: string;
  why: string;
}

/** What the test picker made of a worry about the open letter. */
export interface TestPlan {
  worry: Worry;
  picks: Pick[];
  left: Left[];
}

/** What the letter reader made of a letter from a real company. */
export interface RequestPlan {
  about: AboutId;
  /** Null when the words name no company. */
  company: string | null;
  /** The reason the letter gives, in its own words. Null when it gives none. */
  reason: string | null;
  picks: Pick[];
}

/** What a visitor wrote, and what our agents may do with it. Only one is open at a time. */
export interface Task {
  words: string;
  /** For the test picker: the open letter it is about. */
  worry?: { company: Company; form: Form; answer: Answer; at: "letter" | "send" | "asking" | "result"; land(plan: TestPlan): void };
  /** For the letter reader. */
  letter?: { land(plan: RequestPlan): void };
  /** Called with every answer that the page's own code sent back to the agent. */
  onRefusal?(reason: string): void;
}

let open: Task | null = null;
export const currentTask = () => open;
export function openTask(task: Task | null): void {
  open = task;
}

/** Who read the words: plain rules, a real AI model, or a real model's decisions from a run that was kept. */
export interface Reader {
  name: string;
  real: boolean;
  kept?: { on: string; round: number };
}

/** A plan on the page, with the words it was made from and whoever made it. */
export interface Reading<Plan> {
  words: string;
  plan: Plan;
  by: Reader;
}
