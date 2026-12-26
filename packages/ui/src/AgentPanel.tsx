import { useEffect, useRef, useState, type ReactNode } from "react";
import { mountAgent, type AgentHandle, type AgentMountOptions } from "@forty/agent-site/client";

export interface AgentPanelProps extends AgentMountOptions {
  heading: string;
  intro: string;
  /** Questions to press, for someone who does not know what to ask. */
  examples?: string[];
  /** What else belongs above the chat, once it can answer. */
  extra?: (agent: AgentHandle) => ReactNode;
  /** Called once the assistant can answer. */
  onReady?: (agent: AgentHandle) => void;
  /** Beside the page instead of in it, so that someone can talk and look at the same time. */
  beside?: boolean;
  onClose?: () => void;
}

type Status = "loading" | "needs-key" | "ready" | "failed";

const STATUS_TEXT: Record<Status, string> = {
  loading: "Connecting the assistant…",
  "needs-key":
    "It works without an AI key and understands simple sentences. Add your own key below for real conversation.",
  ready: "The assistant is connected to this page.",
  failed: "The assistant could not load. Everything on this page still works without it.",
};

/**
 * The site's assistant. React renders the empty frame once, and the organisers' runtime
 * fills it, so nothing here may re-render the slots.
 */
export function AgentPanel({ heading, intro, examples = [], extra, onReady, beside = false, onClose, ...options }: AgentPanelProps) {
  const root = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  const [status, setStatus] = useState<Status>("loading");
  const [agent, setAgent] = useState<AgentHandle | null>(null);

  useEffect(() => {
    if (started.current || !root.current) return;
    started.current = true;
    mountAgent(root.current, options).then(
      (agent) => {
        setStatus(agent.needsKey ? "needs-key" : "ready");
        setAgent(agent);
        onReady?.(agent);
      },
      (error: unknown) => {
        console.error("The assistant could not start.", error);
        setStatus("failed");
      },
    );
  });

  useEffect(() => {
    if (!beside) return;
    const before = document.activeElement as HTMLElement | null;
    root.current?.querySelector<HTMLElement>("#ns-input")?.focus({ preventScroll: true });
    const leave = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector("dialog[open]")) onClose?.();
    };
    addEventListener("keydown", leave);
    return () => {
      removeEventListener("keydown", leave);
      before?.focus({ preventScroll: true });
    };
  }, [beside, onClose]);

  return (
    <section className="agent" id="assistant" aria-labelledby="assistant-heading" data-beside={beside || undefined}>
      {beside && (
        <button type="button" className="agent-close" onClick={onClose}>
          Close
        </button>
      )}
      <h2 id="assistant-heading">{heading}</h2>
      <p className="agent-intro">{intro}</p>
      <p className="agent-status" role="status">
        {STATUS_TEXT[status]}
      </p>
      {examples.length > 0 && (
        <div className="agent-examples" role="group" aria-label="Questions to press">
          {examples.map((question) => (
            <button key={question} type="button" className="text-button" disabled={!agent} onClick={() => agent?.say(question)}>
              {question}
            </button>
          ))}
        </div>
      )}
      {agent && extra?.(agent)}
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
