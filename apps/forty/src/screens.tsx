import { companyCalled, type CheckStep, type Crossing, type FortyResult, type Letter, type Report } from "@forty/protocol";
import { useState } from "react";
import type { AgentHandle } from "@forty/agent-site/client";
import type { Rehearsal } from "./check/company.ts";
import { ABOUT } from "./about.ts";
import { OWN, SAMPLES } from "./applications.ts";
import { openAgain, openLetter, partiesFor, prepare, send, type Journey } from "./journey.ts";
import { WorryBox } from "./WorryBox.tsx";

// Plain screens for every step and every ending. The design replaces how they look.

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
  const { application, letter, problem } = journey;
  const { company } = partiesFor(application);
  return (
    <section aria-labelledby="letters">
      <h2 id="letters">Pick a decision letter</h2>
      <div className="letters" role="group" aria-label="Sample letters">
        {SAMPLES.map(({ id, person, ai, company: to }) => (
          <button key={id} type="button" data-do="open-letter" aria-pressed={id === application.id} onClick={() => openLetter(id)}>
            {person}
            <small>{ai === "whole-form" ? "a loan, decided by the earlier AI" : to === "quillbrook" ? "a loan" : "a job"}</small>
          </button>
        ))}
      </div>
      {letter && <LetterView letter={letter} own={application.id === OWN} />}
      {problem && (
        <p role="alert">
          {problem}{" "}
          <button type="button" onClick={() => openAgain()}>
            Try again
          </button>
        </p>
      )}
      {!letter && !problem && <p role="status">{company.name} is writing the letter…</p>}
      {letter && <WorryBox key={letter.id} agent={agent} company={companyCalled(letter.company)} onReply={onReply} />}
      <button type="button" className="main-button" data-do="prepare" disabled={!letter} onClick={() => prepare()}>
        Just show me the forty
      </button>
    </section>
  );
}

function LetterView({ letter, own }: { letter: Letter; own: boolean }) {
  return (
    <article className="letter" aria-label={`Decision letter for ${letter.person}`}>
      <p>
        {letter.company} · {letter.id}
      </p>
      <p>Dear {letter.person},</p>
      <p className="letter-answer">{companyCalled(letter.company).answers[letter.answer]}</p>
      <dl>
        {letter.facts.map(({ id, label, value }) => (
          <div key={id}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p>
        Decided by {letter.ai}. {companyCalled(letter.company).ais[letter.ai]} {own && "This is your own form."}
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
        fingerprints they hold: {ABOUT.witnesses.map(({ name }) => name).join(", ")}. Nothing has been sent yet.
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
  const { report, application } = journey;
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
      <button type="button" className="main-button" onClick={() => openLetter(application.id)}>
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
