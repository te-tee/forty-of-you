import type { AgentHandle } from "@forty/agent-site/client";
import { useEffect, useState } from "react";
import { letRealAiPlay, lookForRealAi, useRealAi } from "../realAi.ts";
import { readWorryOnPage } from "../reading/onPage.ts";
import type { Reader, Reading, TestPlan } from "../reading/task.ts";
import { capital, longDate } from "../words.ts";
import { Fetching } from "./RealAi.tsx";

/** What an agent chose to test first, the visitor's own words it rests on, and who that agent was. */
export function Chosen({ reading, agent }: { reading: Reading<TestPlan>; agent: AgentHandle }) {
  const { words, plan, by } = reading;
  return (
    <section className="chosen" aria-labelledby="chosen" data-reader={by.real ? "ai" : "rules"}>
      <h2 id="chosen">{plan.picks.length ? "What comes first, and why" : "Every fact gets its turn"}</h2>
      {by.kept && <p>These were the words: “{words}”</p>}
      {plan.picks.length > 0 ? (
        <ul>
          {plan.picks.map(({ fact, label, instead, quote, why }) => (
            <li key={fact}>
              <b>{instead ? `${label}: ${instead}` : label}</b> <q>{quote}</q>
              <p>{why}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p>{by.real ? "It found nothing in your words that this form could change." : "Plain rules found nothing here that this form could change."}</p>
      )}
      {plan.left.length > 0 && (
        <ul className="chosen-left" aria-label="What cannot be tested here">
          {plan.left.map(({ quote, why }) => (
            <li key={quote}>
              <q>{quote}</q> <span>{why}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="chosen-by">{whoChose(by)}</p>
      <div className="chosen-links">
        {!by.real && <LetAi agent={agent} label="Let this browser’s own AI read it" onReady={() => readWorryOnPage(agent, words)} />}
        <a className="text-button" href="#ai-test">
          How often does a real AI pick right?
        </a>
      </div>
    </section>
  );
}

function whoChose({ name, real, kept }: Reader): string {
  if (!real) return "Chosen by plain rules, which only know some words and cannot read a sentence.";
  const held = "This page checked that every quote is in your words.";
  if (kept) return `Chosen by ${name}. That is a true run from ${longDate(kept.on)}, round ${kept.round}. Everything else here is live.`;
  return `${capital(`chosen by ${name}`)}. It can be wrong. ${held}`;
}

/** Offers the AI built into this browser, where there is one. */
export function LetAi({ agent, label, onReady }: { agent: AgentHandle; label: string; onReady(): Promise<unknown> }) {
  const state = useRealAi();
  const [busy, setBusy] = useState(false);
  useEffect(() => void lookForRealAi(), []);
  if (typeof state === "object") return <Fetching fetched={state.fetched} />;
  if (!agent.needsKey || !["ready", "to-fetch", "on"].includes(state)) return null;
  const start = async () => {
    setBusy(true);
    if (await letRealAiPlay(agent)) await onReady();
    setBusy(false);
  };
  return (
    <button type="button" className="text-button" data-do="let-ai" disabled={busy} onClick={start}>
      {busy ? "It is reading…" : label}
    </button>
  );
}
