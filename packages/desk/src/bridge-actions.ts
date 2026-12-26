import { shareWithEveryone, type ActionRegistry } from "@forty/agent-site/actions";
import { answerLetter, readCompanyFacts } from "./actions.ts";

/** Any agent site may read what this company says on its public page, and bring it a letter it wrote. Its server decides what to answer. */
export function registerActions(actions: ActionRegistry) {
  actions.register(shareWithEveryone(readCompanyFacts));
  actions.register(shareWithEveryone(answerLetter));
}
