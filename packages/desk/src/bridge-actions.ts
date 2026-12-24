import { shareWithEveryone, type ActionRegistry } from "@forty/agent-site/actions";
import { readCompanyFacts } from "./actions.ts";

/** Any agent site may read what this company already says on its public page. */
export function registerActions(actions: ActionRegistry) {
  actions.register(shareWithEveryone(readCompanyFacts));
}
