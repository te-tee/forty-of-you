import { Recorder } from "@forty/on-device";

/** Notes what a real AI model decides in the chat, so that a visitor can keep the run. It never leaves the page by itself. */
export const recorder = new Recorder();

let steps = 0;
const listeners = new Set<() => void>();
export const stepsSoFar = () => steps;
export function onSteps(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function listenTo<Model extends { chat: unknown }>(model: Model): Model {
  return recorder.watch(model, () => {
    steps += 1;
    for (const listener of listeners) listener();
  });
}
