import type { AgentHandle } from "@forty/agent-site/client";
import { companyWithId, wondersOn } from "@forty/protocol";
import { Frieze } from "@forty/ui";
import { useMemo, useState } from "react";
import { OWN, SAMPLES } from "../applications.ts";
import { openAgain, openLetter, partiesFor, type Journey } from "../journey.ts";
import { DecisionLetter, LetterOnItsWay } from "./DecisionLetter.tsx";
import { LetterTabs } from "./LetterTabs.tsx";
import { Shelf } from "./Shelf.tsx";
import { useLandingFocus } from "./useLandingFocus.ts";
import { WorryBox } from "./WorryBox.tsx";

export interface LetterScreenProps {
  journey: Extract<Journey, { at: "letter" }>;
  agent: AgentHandle | null;
  /** What the guide said last. */
  said: string | null;
  onReply(reply: string | null): void;
  onOwn(): void;
  /** Opens the letter that works with any company. */
  onRealLetter(): void;
  /** Plays the first letter's story by itself. */
  onPlay(): void;
  /** Plays what a real AI once made of someone's words. Null while no such run is kept. */
  onWatch: (() => void) | null;
  /** Opens the visitor's own form again, with the answers behind this letter. */
  onChangeOwn(): void;
}

/** The first page: a letter with an answer, and one question to ask about it. */
export function LetterScreen({ journey, agent, said, onReply, onOwn, onRealLetter, onPlay, onWatch, onChangeOwn }: LetterScreenProps) {
  const heading = useLandingFocus<HTMLHeadingElement>();
  const { application, letter, problem } = journey;
  const company = companyWithId(application.company);
  const own = application.id === OWN;
  const [asked, setAsked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const first = application.person.split(" ")[0];
  const answer = letter?.answer ?? "no";
  const questions = useMemo(() => (letter ? wondersOn(company, letter.form) : []), [company, letter]);
  const otherLetter = own ? undefined : SAMPLES.find(({ person, id }) => person === application.person && id !== application.id);

  return (
    <section className="desk" aria-labelledby="letters">
      <div className="desk-words">
        <h1 id="letters" tabIndex={-1} ref={heading}>Would it still be {answer} if one thing about you were different?</h1>
        <p className="lead">
          {own ? `An AI said ${answer} to your ${company.application}.` : `Try it as ${first}. An AI said ${answer} to ${first}’s ${company.application}.`} Ask
          that same AI again, forty times, with something changed each time.
        </p>
        <WorryBox key={application.id} agent={agent} company={company} form={letter?.form ?? null} answer={answer} onReply={onReply} onBusy={setBusy} />
        <p role="status" className="guide-said" data-said>
          {said}
        </p>
        <p className="real-letter">
          <button type="button" className="text-button play" data-do="play" onClick={onPlay}>
            <svg viewBox="0 0 12 12" aria-hidden="true">
              <path d="M2 1v10l9-5z" />
            </svg>
            Play it for me
          </button>{" "}
          {onWatch && (
            <button type="button" className="text-button play" data-do="watch-ai" onClick={onWatch}>
              Watch a real AI read one
            </button>
          )}{" "}
          Got a letter from a real company?{" "}
          <button type="button" className="text-button" data-do="real-letter" onClick={onRealLetter}>
            Write to them today
          </button>
        </p>
      </div>
      <div className="desk-sheets">
        <LetterTabs person={own ? null : application.person} onOpen={openLetter} onOwn={onOwn} />
        {letter ? (
          <DecisionLetter letter={letter} marked={asked ? [asked] : []} />
        ) : (
          <LetterOnItsWay company={partiesFor(application).company.name} problem={problem} onRetry={openAgain} />
        )}
        {own && (
          <button type="button" className="text-button letter-other" data-do="change-own" onClick={onChangeOwn}>
            Change your answers
          </button>
        )}
        {otherLetter && (
          <button
            type="button"
            className="text-button letter-other"
            data-do="open-letter"
            data-letter={otherLetter.id}
            onClick={() => openLetter(otherLetter.id)}
          >
            {otherLetter.ai === "whole-form" ? "See what their earlier AI said to the same form" : "Back to the AI they use now"}
          </button>
        )}
      </div>
      <Frieze questions={questions} onQuestion={setAsked} quiet={busy} />
      <Shelf />
    </section>
  );
}
