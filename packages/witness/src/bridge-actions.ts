import { shareWithEveryone, type ActionRegistry } from "@forty/agent-site/actions";
import { listSeals } from "./actions.ts";

/** Any agent site may ask which fingerprints this witness holds. */
export function registerActions(actions: ActionRegistry) {
  actions.register(shareWithEveryone(listSeals));
}
