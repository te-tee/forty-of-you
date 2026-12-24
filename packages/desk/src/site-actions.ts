import type { ActionRegistry } from "@forty/agent-site/actions";
import { readCompanyFacts } from "./actions.ts";

export function registerActions(actions: ActionRegistry) {
  actions.register(readCompanyFacts);
}
