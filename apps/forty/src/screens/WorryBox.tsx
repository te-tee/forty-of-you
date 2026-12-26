import type { AgentHandle } from "@forty/agent-site/client";
import { worriesFor, type Answer, type Company, type Form } from "@forty/protocol";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { prepare } from "../journey.ts";
import { readWorryOnPage } from "../reading/onPage.ts";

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

/** On a slow connection the guide comes later than the letter. */
const GUIDE_COMES_WITHIN = 15_000;
const NO_ANSWER = "Our agents could not read this just now. Empty the box and press the button to ask about everything.";

/** As much as a pasted part of a letter. */
const LONGEST = 1_500;

/** One box for plain words. An agent reads them, chooses what to test and says why. Left empty, it asks about everything. */
export function WorryBox({ agent, company, form, answer, onReply, onBusy }: WorryBoxProps) {
  const [text, setText] = useState("");
  const [thinking, setThinking] = useState(false);
  /** A question from before the guide was there. It is kept until the guide can answer. */
  const [waiting, setWaiting] = useState<string | null>(null);
  const busy = thinking || waiting !== null;
  const hasWords = Boolean(text.trim());

  const write = (words: string) => {
    setText(words);
    onBusy(Boolean(words));
  };
  const ask = async (words: string) => {
    if (thinking || !form) return;
    if (!words.trim()) return prepare();
    if (!agent) {
      onReply(null);
      return setWaiting(words);
    }
    setThinking(true);
    onReply(null);
    const read = await readWorryOnPage(agent, words.trim());
    setThinking(false);
    if (!read) onReply(NO_ANSWER);
  };
  useEffect(() => {
    if (waiting === null) return;
    if (agent) {
      setWaiting(null);
      void ask(waiting);
      return;
    }
    const timer = setTimeout(() => {
      setWaiting(null);
      onReply(NO_ANSWER);
    }, GUIDE_COMES_WITHIN);
    return () => clearTimeout(timer);
  }, [waiting, agent]);
  const box = useRef<HTMLTextAreaElement>(null);
  // It grows with what stands in it.
  useEffect(() => {
    const { current: area } = box;
    if (!area) return;
    area.style.height = "auto";
    if (text) area.style.height = `${area.scrollHeight}px`;
  }, [text]);
  /** Enter sends it, as in a box of one line. Shift and Enter starts a new line. */
  const send = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void ask(text);
  };

  return (
    <form className="worry" onSubmit={submit}>
      <label htmlFor="worry">What do you wonder about this answer?</label>
      <div className="worry-box">
        <textarea
          id="worry"
          ref={box}
          rows={1}
          value={text}
          maxLength={LONGEST}
          placeholder="Say what happened, in your own words"
          onChange={(event) => write(event.target.value)}
          onKeyDown={send}
        />
        <button type="submit" className="main-button" data-do={hasWords ? "worry" : "prepare"} disabled={!form || busy}>
          {busy ? "Reading…" : "Ask forty times"}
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
              disabled={!agent || busy}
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
