import type { ActionRegistry } from "@forty/agent-site/actions";
import { askLender, chooseWorry, listChangeableFacts, readAbout, readPage, writeRequest } from "./actions.ts";

export function registerActions(actions: ActionRegistry) {
  for (const action of [readAbout, readPage, listChangeableFacts, chooseWorry, askLender, writeRequest]) {
    actions.register(action);
  }
}
