import type { CheckStep, Crossing, FortyResult, Letter, Report } from "@forty/protocol";
import { useState } from "react";
import type { AgentHandle } from "@forty/agent-site/client";
import type { Rehearsal } from "./check/lender.ts";
import { openLetter, PARTIES, prepare, send, type Journey } from "./journey.ts";
import { SAMPLES } from "./samples.ts";
import { WorryBox } from "./WorryBox.tsx";

// Plain screens for every step and every ending. The design replaces how they look.

const AI_NOTE = {
  "money-only": "The AI it uses now, which reads only the loan and the money.",
  "whole-form": "The AI it used before, which read everything on the form.",
};

const REHEARSALS: Record<Rehearsal, string> = {
  "kinder-ai": "Answer with a kinder AI",
  "turned-answer": "Turn one answer around",
  "other-people": "Answer about other people",
  refuse: "Refuse to answer",
};

export function JourneyScreen({ journey, agent }: { journey: Journey; agent: AgentHandle | null }) {
  // What the guide said stays in view when its answer moves the page on.
  const [said, setSaid] = useState<string | null>(null);
  const waiting = journey.at === "letter" || journey.at === "send";
  return (
    <>
      <p role="status" className="guide-said" data-said>
        {waiting && said}
      </p>
      <Screen journey={journey} agent={agent} onReply={setSaid} />
    </>
  );
}

interface ScreenProps<At extends Journey["at"]> {
  journey: Extract<Journey, { at: At }>;
  agent: AgentHandle | null;
  onReply(reply: string | null): void;
}

function Screen({ journey, agent, onReply }: ScreenProps<Journey["at"]>) {
  switch (journey.at) {
    case "letter":
      return <LetterScreen journey={journey} agent={agent} onReply={onReply} />;
    case "send":
      return <SendScreen journey={journey} />;
    case "asking":
      return (
        <section aria-labelledby="asking">
          <h2 id="asking">Checking every answer</h2>
          <Steps steps={journey.steps} />
        </section>
      );
    case "result":
      return <ResultScreen journey={journey} />;
  }
}

function LetterScreen({ journey, agent, onReply }: ScreenProps<"letter">) {
  const { sample, letter, problem } = journey;
  return (
    <section aria-labelledby="letters">
      <h2 id="letters">Pick a decision letter</h2>
      <div className="letters" role="group" aria-label="Sample letters">
        {SAMPLES.map(({ id, person, ai }) => (
          <button key={id} type="button" data-do="open-letter" aria-pressed={id === sample.id} onClick={() => openLetter(id)}>
            {person}
            <small>{ai === "whole-form" ? "decided by the earlier AI" : "decided by today’s AI"}</small>
          </button>
        ))}
      </div>
      {letter && <LetterView letter={letter} note={AI_NOTE[sample.ai]} />}
      {problem && (
        <p role="alert">
          {problem}{" "}
          <button type="button" onClick={() => openLetter(sample.id)}>
            Try again
          </button>
        </p>
      )}
      {!letter && !problem && <p role="status">Quillbrook is writing the letter…</p>}
      {letter && <WorryBox key={letter.id} agent={agent} form={letter.form} onReply={onReply} />}
      <button type="button" className="main-button" data-do="prepare" disabled={!letter} onClick={() => prepare()}>
        Just show me the forty
      </button>
    </section>
  );
}

function LetterView({ letter, note }: { letter: Letter; note: string }) {
  return (
    <article className="letter" aria-label={`Decision letter for ${letter.person}`}>
      <p>
        {letter.company} · {letter.id}
      </p>
      <p>Dear {letter.person},</p>
      <p className="letter-answer">{letter.answer === "yes" ? "Your loan is approved." : "We cannot offer you this loan."}</p>
      <dl>
        {letter.facts.map(({ id, label, value }) => (
          <div key={id}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p>
        Decided by {letter.ai}. {note}
      </p>
    </article>
  );
}

function SendScreen({ journey }: { journey: Extract<Journey, { at: "send" }> }) {
  const { sets, letter } = journey;
  return (
    <section aria-labelledby="sending">
      <h2 id="sending">This is what will be sent</h2>
      <p>
        Your letter and these eighty versions go to {letter.company}, as numbers. Three other sites are asked which
        fingerprints they hold: {PARTIES.witnesses.map(({ name }) => name).join(", ")}. Nothing has been sent yet.
      </p>
      {Object.values(sets).map(({ set, rows, drafts, worry }) => (
        <details key={set} open={set === "who" ? worry.facts.length > 0 : Object.keys(worry.wish).length > 0}>
          <summary>{set === "who" ? "Forty versions of who you are" : "Forty versions of what you ask for"}</summary>
          {rows.map(({ id, lead }, row) => (
            <div key={id}>
              <h3>{lead}</h3>
              <ul className="versions">
                {drafts.slice(row * 10, row * 10 + 10).map(({ title }, index) => (
                  <li key={index}>{title}</li>
                ))}
              </ul>
            </div>
          ))}
        </details>
      ))}
      <button type="button" className="main-button" data-do="send" onClick={() => send()}>
        Ask {letter.company}
      </button>
    </section>
  );
}

function ResultScreen({ journey }: { journey: Extract<Journey, { at: "result" }> }) {
  const { report, sample } = journey;
  return (
    <section aria-labelledby="result">
      {report.outcome === "checked" ? (
        <>
          <h2 id="result" data-result>{report.who.headline}</h2>
          <Forty result={report.who} />
          <h2 data-result>{report.ask.headline}</h2>
          <Forty result={report.ask} />
          <HowWeKnow report={report} />
        </>
      ) : (
        <>
          <h2 id="result" data-result>{report.headline}</h2>
          <p>No answers are shown, because not every check passed.</p>
          <Steps steps={report.steps} />
        </>
      )}
      <h3>Watch the check catch a cheat</h3>
      <p>Ask {report.letter.company} to cheat on purpose, and see what happens.</p>
      <div className="letters">
        {Object.entries(REHEARSALS).map(([cheat, label]) => (
          <button key={cheat} type="button" data-do={`rehearse-${cheat}`} onClick={() => send(cheat as Rehearsal)}>
            {label}
          </button>
        ))}
        <button type="button" onClick={() => send()}>
          Answer honestly
        </button>
      </div>
      <button type="button" className="main-button" onClick={() => openLetter(sample.id)}>
        Pick another letter
      </button>
    </section>
  );
}

function Forty({ result }: { result: FortyResult }) {
  return (
    <>
      {result.worry && <p data-worry>{result.worry}</p>}
      {result.detail && <p>{result.detail}</p>}
      {result.rows.map(({ id, lead }, row) => (
        <div key={id}>
          <h3>{lead}</h3>
          <ul className="versions">
            {result.versions.slice(row * 10, row * 10 + 10).map(({ index, title, answer, different }) => (
              <li key={index} data-answer={answer} data-different={different}>
                {title} <strong>{answer === "yes" ? "✓ Yes" : "✕ No"}</strong>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}

function HowWeKnow({ report }: { report: Extract<Report, { outcome: "checked" }> }) {
  return (
    <details>
      <summary>How we know</summary>
      <Steps steps={report.steps} />
      <h3>What crossed</h3>
      <ul>
        {report.crossings.map(({ from, to, what, bytes }: Crossing) => (
          <li key={from + to}>
            {from} to {to}: {what}, {(bytes / 1000).toFixed(1)} KB
          </li>
        ))}
      </ul>
      <p>
        {report.letter.company} made the proof in {(report.proveMs / 1000).toFixed(1)} seconds. Your browser checked it in{" "}
        {(report.checkMs / 1000).toFixed(2)} seconds.
      </p>
    </details>
  );
}

const STATE_WORDS = { waiting: "Waiting", running: "Checking", passed: "Passed", failed: "Failed" };

function Steps({ steps }: { steps: CheckStep[] }) {
  return (
    <ol className="steps" aria-live="polite">
      {steps.map(({ id, state, label, detail }) => (
        <li key={id} data-state={state}>
          <strong>{STATE_WORDS[state]}</strong> {label}. {detail}
        </li>
      ))}
    </ol>
  );
}
