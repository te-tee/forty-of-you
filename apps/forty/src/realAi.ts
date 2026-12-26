import type { AgentHandle } from "@forty/agent-site/client";
import { browserName, builtInAi, startBuiltInAi, type ChatModel } from "@forty/on-device";
import { useSyncExternalStore } from "react";

/** The AI built into this browser: whether there is one, and whether it plays our agents now. */
export type RealAiState = "unknown" | "none" | "to-fetch" | "ready" | "failed" | "on" | { fetched: number };

let state: RealAiState = "unknown";
let model: ChatModel | null = null;
const listeners = new Set<() => void>();
function go(next: RealAiState) {
  state = next;
  for (const listener of listeners) listener();
}
const listen = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const useRealAi = () => useSyncExternalStore(listen, () => state);

export async function lookForRealAi(): Promise<void> {
  if (state === "unknown") go(await builtInAi());
}

/** Gets the browser's model ready, once. The browser may fetch it first, which it does only after a press. */
export async function readyRealAi(): Promise<ChatModel | null> {
  if (model) return model;
  go({ fetched: 0 });
  try {
    model = await startBuiltInAi((fetched) => go({ fetched }));
    go("ready");
    return model;
  } catch (problem) {
    console.warn("The browser's own AI did not start.", problem);
    go("failed");
    return null;
  }
}

/** Lets it play our agents from now on, in the chat and on the page. */
export async function letRealAiPlay(agent: AgentHandle): Promise<boolean> {
  const real = await readyRealAi();
  if (!real) return false;
  agent.playWith(real, `${browserName()}’s own AI`);
  go("on");
  return true;
}

export async function backToRules(agent: AgentHandle): Promise<void> {
  agent.playWith(null, "Plain rules, no AI key needed");
  go("ready");
}
