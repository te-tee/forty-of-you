import { useState, type FormEvent } from "react";
import type { AgentHandle } from "@forty/agent-site/client";
import type { Form } from "@forty/protocol";

/** Worries to press, for someone who does not want to type. */
function readyWorries(form: Form): string[] {
  const less = Math.round((form.amount * 0.92) / 1_000) * 1_000;
  return [
    "I think it was because of where I live.",
    `Would a ${form.sex === "woman" ? "man" : "woman"} have got another answer?`,
    "Was it my age?",
    `What if I had asked for $${less.toLocaleString("en-US")} and someone signed too?`,
  ];
}

/** One box for plain words. What someone writes goes to the guide, who sets up the versions. */
export function WorryBox({ agent, form, onReply }: { agent: AgentHandle | null; form: Form; onReply(reply: string | null): void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  const ask = async (words: string) => {
    if (!agent || busy || !words.trim()) return;
    setBusy(true);
    onReply(null);
    try {
      onReply(await agent.ask(words.trim()));
    } catch (problem) {
      console.warn("The guide could not answer.", problem);
      onReply("The guide could not answer just now. You can still press the button below.");
    } finally {
      setBusy(false);
    }
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void ask(text);
  };

  return (
    <form className="worry" onSubmit={submit}>
      <label htmlFor="worry">What do you wonder about this decision?</label>
      <div className="worry-line">
        <input
          id="worry"
          value={text}
          maxLength={300}
          autoComplete="off"
          placeholder="I think it was because of…"
          onChange={(event) => setText(event.target.value)}
        />
        <button type="submit" data-do="worry" disabled={!agent || busy || !text.trim()}>
          {busy ? "Thinking…" : "Try it"}
        </button>
      </div>
      <div className="letters" role="group" aria-label="Or pick one">
        {readyWorries(form).map((words) => (
          <button
            key={words}
            type="button"
            data-do="ready-worry"
            disabled={!agent || busy}
            onClick={() => {
              setText(words);
              void ask(words);
            }}
          >
            {words}
          </button>
        ))}
      </div>
    </form>
  );
}
