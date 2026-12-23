import type { ActionRegistry } from "@forty/agent-site/actions";
import { readLenderFacts } from "./actions.ts";

export function registerActions(actions: ActionRegistry) {
  actions.register(readLenderFacts);
}
