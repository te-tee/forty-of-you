import type { ActionRegistry } from "@forty/agent-site/actions";
import { listChangeableFacts, readAbout } from "./actions.ts";

export function registerActions(actions: ActionRegistry) {
  actions.register(readAbout);
  actions.register(listChangeableFacts);
}
