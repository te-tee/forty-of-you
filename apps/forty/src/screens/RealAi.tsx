import type { AgentHandle } from "@forty/agent-site/client";
import { useEffect } from "react";
import { backToRules, letRealAiPlay, lookForRealAi, useRealAi } from "../realAi.ts";

/**
 * Lets the AI model built into this browser play the agents without a key. Where there is none, nothing shows, and
 * the plain rules answer as always.
 */
export function RealAi({ agent }: { agent: AgentHandle }) {
  const state = useRealAi();
  useEffect(() => {
    if (agent.needsKey) void lookForRealAi();
  }, [agent]);
  if (state === "unknown" || state === "none" || !agent.needsKey) return null;
  return (
    <div className="real-ai">
      {(state === "ready" || state === "to-fetch") && (
        <>
          <button type="button" className="side-button" data-do="real-ai" onClick={() => letRealAiPlay(agent)}>
            Let a real AI answer
          </button>
          <p>
            Your browser has one built in. It runs on this computer, needs no key, and sends nothing anywhere.
            {state === "to-fetch" && " It is a large download, once."}
          </p>
        </>
      )}
      {typeof state === "object" && <Fetching fetched={state.fetched} />}
      {state === "failed" && <p role="alert">Your browser’s own AI did not start, so the plain rules go on answering.</p>}
      {state === "on" && (
        <>
          <p>
            <b>Your browser’s own AI answers now.</b> It is small, so keep it simple. It can be wrong, and it never decides a
            check.
          </p>
          <button type="button" className="side-button" onClick={() => backToRules(agent)}>
            Back to plain rules
          </button>
        </>
      )}
    </div>
  );
}

export const Fetching = ({ fetched }: { fetched: number }) => (
  <label className="fetching">
    Your browser is getting its AI ready
    <progress value={fetched} max={1} />
  </label>
);
