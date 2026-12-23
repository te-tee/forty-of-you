import { shareWithEveryone, type ActionRegistry } from "@forty/agent-site/actions";
import { listChangeableFacts, readAbout } from "./actions.ts";

/** Any agent site may read what this site says about itself. */
export function registerActions(actions: ActionRegistry) {
  actions.register(shareWithEveryone(readAbout));
  actions.register(shareWithEveryone(listChangeableFacts));
}
