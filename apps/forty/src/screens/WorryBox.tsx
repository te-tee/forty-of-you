import type { AgentHandle } from "@forty/agent-site/client";
import { worriesFor, type Answer, type Company, type Form } from "@forty/protocol";
import { useState, type FormEvent } from "react";
import { prepare } from "../journey.ts";

export interface WorryBoxProps {
  agent: AgentHandle | null;
  company: Company;
  /** The open letter's form and answer, or null while it is on its way. */
  form: Form | null;
  answer: Answer;
  onReply(reply: string | null): void;
  /** Called when someone begins or stops writing here. */
  onBusy(busy: boolean): void;
}

/** One box for plain words. What someone writes goes to the guide, who sets up the versions. Left empty, it asks about everything. */
export function WorryBox({ agent, company, form, answer, onReply, onBusy }: WorryBoxProps) {
  const [text, setText] = useState("");
  const [thinking, setThinking] = useState(false);
  const hasWords = Boolean(text.trim());

  const write = (words: string) => {
    setText(words);
    onBusy(Boolean(words));
  };
  const ask = async (words: string) => {
    if (thinking || !form) return;
    if (!words.trim() || !agent) return prepare();
    setThinking(true);
    onReply(null);
    try {
      onReply(await agent.ask(words.trim()));
    } catch (problem) {
      console.warn("The guide could not answer.", problem);
      onReply("The guide could not answer just now. Empty the box and press the button to ask about everything.");
    } finally {
      setThinking(false);
    }
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void ask(text);
  };

  return (
    <form className="worry" onSubmit={submit}>
      <label htmlFor="worry">What do you wonder about this answer?</label>
      <div className="worry-box">
        <input
          id="worry"
          value={text}
          maxLength={300}
          autoComplete="off"
          placeholder="I think it was because of…"
          onChange={(event) => write(event.target.value)}
        />
        <button type="submit" className="main-button" data-do={hasWords ? "worry" : "prepare"} disabled={!form || thinking}>
          {thinking ? "Thinking…" : "Ask forty times"}
        </button>
      </div>
      <div className="worry-ready" role="group" aria-label="Or pick one">
        {form &&
          worriesFor(company, form, answer).map((words) => (
            <button
              key={words}
              type="button"
              className="text-button"
              data-do="ready-worry"
              disabled={!agent || thinking}
              onClick={() => {
                write(words);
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
