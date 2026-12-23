import { shareWithEveryone, type ActionRegistry } from "@forty/agent-site/actions";
import { readLenderFacts } from "./actions.ts";

/** Any agent site may read what this lender already says on its public page. */
export function registerActions(actions: ActionRegistry) {
  actions.register(shareWithEveryone(readLenderFacts));
}
