import type { ActionRegistry } from "@forty/agent-site/actions";
import { answerLetter, readCompanyFacts } from "./actions.ts";

export function registerActions(actions: ActionRegistry) {
  actions.register(readCompanyFacts);
  actions.register(answerLetter);
}
