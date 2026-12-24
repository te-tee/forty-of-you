import type { ActionRegistry } from "@forty/agent-site/actions";
import {
  applyForThem,
  askCompany,
  chooseWorry,
  listChangeableFacts,
  listFormQuestions,
  readAbout,
  readPage,
  writeRequest,
} from "./actions.ts";

const ACTIONS = [
  readAbout,
  readPage,
  listChangeableFacts,
  chooseWorry,
  askCompany,
  listFormQuestions,
  applyForThem,
  writeRequest,
];

export function registerActions(actions: ActionRegistry) {
  for (const action of ACTIONS) {
    actions.register(action);
  }
}
