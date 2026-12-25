import type { AgentHandle } from "@forty/agent-site/client";
import { builtInAi, played, startBuiltInAi, type Recording } from "@forty/on-device";
import { useEffect, useState, useSyncExternalStore } from "react";
import { SAMPLES } from "../applications.ts";
import { openLetter } from "../journey.ts";
import { onSteps, recorder, stepsSoFar } from "../recorder.ts";
import { longDate } from "../words.ts";

/** The last true run, when one was kept. See docs/real-ai.md. */
const RECORDINGS = import.meta.glob<Recording>("../recordings/*.json", { import: "default" });
const load = Object.values(RECORDINGS).at(-1);

type State = "none" | "to-fetch" | "ready" | "failed" | { fetched: number } | "on" | Recording;

/**
 * Lets a real AI model play the agents without a key: the one built into this browser, or a true recording.
 * Where there is neither, nothing shows, and the plain rules answer as always.
 */
export function RealAi({ agent }: { agent: AgentHandle }) {
  const [state, setState] = useState<State>("none");
  const [next, setNext] = useState(0);
  const steps = useSyncExternalStore(onSteps, stepsSoFar);
  useEffect(() => {
    if (agent.needsKey) void builtInAi().then(setState);
  }, [agent]);

  const start = async () => {
    setState({ fetched: 0 });
    try {
      agent.playWith(await startBuiltInAi((fetched) => setState({ fetched })), "This browser’s own AI");
      setState("on");
    } catch (problem) {
      console.warn("The browser's own AI did not start.", problem);
      setState("failed");
    }
  };
  const stop = async () => {
    agent.playWith(null, "Plain rules, no AI key needed");
    setNext(0);
    setState(await builtInAi());
  };
  const watch = async () => {
    const recording = await load!();
    await openLetter(SAMPLES[0]!.id);
    agent.playWith(played(recording), "A recorded AI");
    setState(recording);
  };

  if (typeof state === "object" && "steps" in state) {
    const question = state.questions[next];
    return (
      <div className="real-ai">
        <p>
          <b>This is {state.model}, recorded on {longDate(state.recordedAt)}.</b> What it chose and said is recorded. The
          agents, the other sites and this page are live.
        </p>
        <div className="buttons">
          {question && (
            <button
              type="button"
              className="main-button"
              onClick={() => {
                agent.say(question);
                setNext(next + 1);
              }}
            >
              Ask “{question}”
            </button>
          )}
          <button type="button" className="side-button" onClick={stop}>
            Back to plain rules
          </button>
        </div>
      </div>
    );
  }
  if (typeof state === "object") {
    return (
      <div className="real-ai">
        <label>
          Your browser is getting its AI ready
          <progress value={state.fetched} max={1} />
        </label>
      </div>
    );
  }
  const canStart = state === "ready" || state === "to-fetch";
  if (!canStart && state !== "on" && state !== "failed" && !(load && agent.needsKey) && !steps) return null;
  return (
    <div className="real-ai">
      {canStart && (
        <>
          <button type="button" className="side-button" data-do="real-ai" onClick={start}>
            Let a real AI answer
          </button>
          <p>
            Your browser has one built in. It runs on this computer, needs no key, and sends nothing anywhere.
            {state === "to-fetch" && " It is a large download, once."}
          </p>
        </>
      )}
      {state === "failed" && <p role="alert">Your browser’s own AI did not start, so the plain rules go on answering.</p>}
      {state === "on" && (
        <>
          <p>
            <b>Your browser’s own AI answers now.</b> It is small, so keep it simple. It can be wrong, and it never decides a
            check.
          </p>
          <button type="button" className="side-button" onClick={stop}>
            Back to plain rules
          </button>
        </>
      )}
      {load && agent.needsKey && state !== "on" && (
        <button type="button" className="side-button" data-do="watch-ai" onClick={watch}>
          Watch a real AI do it
        </button>
      )}
      {steps > 0 && (
        <button type="button" className="text-button" data-do="save-run" onClick={save}>
          Save what the AI chose and said
        </button>
      )}
    </div>
  );
}

/** Gives the visitor their own run as a file. It holds what they asked and what the AI answered, and no key. */
function save() {
  const file = new Blob([JSON.stringify(recorder.take(), null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = "forty-of-you-ai-run.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1_000);
}
