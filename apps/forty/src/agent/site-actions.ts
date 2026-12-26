import type { ActionRegistry } from "@forty/agent-site/actions";
import {
  applyForThem,
  askCompany,
  chooseTests,
  fillRequest,
  listFormQuestions,
  readAbout,
  readLetter,
  readPage,
  readWorry,
  writeRequest,
} from "./actions.ts";

const ACTIONS = [
  readAbout,
  readPage,
  readWorry,
  chooseTests,
  readLetter,
  fillRequest,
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
