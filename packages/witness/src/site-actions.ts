import type { ActionRegistry } from "@forty/agent-site/actions";
import { listSeals } from "./actions.ts";

export function registerActions(actions: ActionRegistry) {
  actions.register(listSeals);
}
