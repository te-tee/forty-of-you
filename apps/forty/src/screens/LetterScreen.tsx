import type { AgentHandle } from "@forty/agent-site/client";
import { Frieze } from "@forty/ui";
import { useMemo, useState } from "react";
import { openLetter, PARTIES, type Journey } from "../journey.ts";
import { SAMPLES } from "../samples.ts";
import { questionsAbout, type LineId } from "../words.ts";
import { DecisionLetter, LetterOnItsWay } from "./DecisionLetter.tsx";
import { LetterTabs } from "./LetterTabs.tsx";
import { Shelf } from "./Shelf.tsx";
import { WorryBox } from "./WorryBox.tsx";

export interface LetterScreenProps {
  journey: Extract<Journey, { at: "letter" }>;
  agent: AgentHandle | null;
  /** What the guide said last. */
  said: string | null;
  onReply(reply: string | null): void;
  onOwn(): void;
}

/** The first page: a letter with an answer, and one question to ask about it. */
export function LetterScreen({ journey, agent, said, onReply, onOwn }: LetterScreenProps) {
  const { sample, letter, problem } = journey;
  const [asked, setAsked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const first = sample.person.split(" ")[0];
  const answer = letter?.answer ?? "no";
  const questions = useMemo(() => (letter ? questionsAbout(letter.form) : []), [letter]);
  const otherLetter = SAMPLES.find(({ person, id }) => person === sample.person && id !== sample.id);

  return (
    <section className="desk" aria-labelledby="letters">
      <div className="desk-words">
        <h1 id="letters">Would it still be {answer} if one thing about you were different?</h1>
        <p className="lead">
          Try it as {first}. An AI said {answer} to {first}’s loan. Ask that same AI again, forty times, with something
          changed each time.
        </p>
        <WorryBox key={sample.id} agent={agent} form={letter?.form ?? null} answer={answer} onReply={onReply} onBusy={setBusy} />
        <p role="status" className="guide-said" data-said>
          {said}
        </p>
      </div>
      <div className="desk-sheets">
        <LetterTabs person={sample.person} onOpen={openLetter} onOwn={onOwn} />
        {letter ? (
          <DecisionLetter letter={letter} marked={asked ? [asked as LineId] : []} />
        ) : (
          <LetterOnItsWay company={PARTIES.lender.name} problem={problem} onRetry={() => openLetter(sample.id)} />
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
