import { useEffect, useRef, useState } from "react";
import { mountAgent, type AgentMountOptions } from "@forty/agent-site/client";

export interface AgentPanelProps extends AgentMountOptions {
  heading: string;
  intro: string;
}

type Status = "loading" | "needs-key" | "ready" | "failed";

const STATUS_TEXT: Record<Status, string> = {
  loading: "Connecting the assistant…",
  "needs-key": "The assistant needs your own AI key. Add it under AI model settings.",
  ready: "The assistant is connected to this page.",
  failed: "The assistant could not load. Everything on this page still works without it.",
};

/**
 * The site's assistant. React renders the empty frame once, and the organisers' runtime
 * fills it, so nothing here may re-render the slots.
 */
export function AgentPanel({ heading, intro, ...options }: AgentPanelProps) {
  const root = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  const [status, setStatus] = useState<Status>("loading");

  useEffect(() => {
    if (started.current || !root.current) return;
    started.current = true;
    mountAgent(root.current, options).then(
      ({ needsKey }) => setStatus(needsKey ? "needs-key" : "ready"),
      (error: unknown) => {
        console.error("The assistant could not start.", error);
        setStatus("failed");
      },
    );
  });

  return (
    <section className="agent" id="assistant" aria-labelledby="assistant-heading">
      <h2 id="assistant-heading">{heading}</h2>
      <p>{intro}</p>
      <p className="agent-status" role="status">
        {STATUS_TEXT[status]}
      </p>
      <div id="agent-app" ref={root}>
        <div data-ns-slot="header" />
        <div className="agent-columns">
          <div data-ns-slot="chat" />
          <div data-ns-slot="agents" />
        </div>
        <div data-ns-slot="settings" />
      </div>
      <p className="agent-note">
        Your messages, and what the assistant reads on this page, go to the AI provider you choose. Your key stays in
        this browser. Anything that cannot be undone asks you first.
      </p>
    </section>
  );
}
