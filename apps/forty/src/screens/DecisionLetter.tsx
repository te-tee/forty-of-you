import { askedOn, companyCalled, linesOn, type Letter } from "@forty/protocol";
import { takePrint } from "@forty/ui";
import { useLayoutEffect, useRef } from "react";
import { longDate } from "../words.ts";
import { keepPrint } from "./print.ts";

export interface DecisionLetterProps {
  letter: Letter;
  /** The lines the page points to now. */
  marked?: string[];
  /** The answers in the sentence about what they asked for that the page points to. */
  askedMarked?: string[];
}

/** The company's letter, in the company's own voice. */
export function DecisionLetter({ letter, marked = [], askedMarked = [] }: DecisionLetterProps) {
  const paper = useRef<HTMLElement>(null);
  const company = companyCalled(letter.company);
  const lines = linesOn(company, letter.form);
  const asked = askedOn(company, letter.form);
  const said = [...lines.flatMap(({ fields }) => fields), ...asked.map(({ field }) => field)];
  const more = letter.facts.filter(({ id }) => !said.includes(id));

  // When the letter leaves the page, it is this very letter that gets folded.
  useLayoutEffect(() => {
    const element = paper.current!;
    return () => {
      if (element.offsetParent) keepPrint(takePrint(element, letter.answer));
    };
  }, [letter]);

  return (
    <article className="letter" ref={paper} aria-label={`Decision letter for ${letter.person}`}>
      <header>
        <b>{letter.company}</b>
        <time dateTime={letter.decidedAt}>{longDate(letter.decidedAt)}</time>
      </header>
      <p>Dear {letter.person},</p>
      <p>
        {asked.map(({ text, field }, index) =>
          field ? (
            <span key={index} className="pointed" data-on={askedMarked.includes(field)}>
              {text}
            </span>
          ) : (
            text
          ),
        )}
      </p>
      <p className="letter-answer">The answer is {letter.answer}.</p>
      <p>Decided by our AI, {letter.ai}, from your form.</p>
      <dl>
        {lines.map(({ id, label, value }) => (
          <div key={id}>
            <dt>{label}</dt>
            <dd>
              <span className="pointed" data-on={marked.includes(id)}>
                {value}
              </span>
            </dd>
          </div>
        ))}
      </dl>
      <details>
        <summary>And {more.length} more details</summary>
        <dl>
          {more.map(({ id, label, value }) => (
            <div key={id}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </details>
    </article>
  );
}

/** Where the letter will be, while the company writes it. */
export function LetterOnItsWay({ company, problem, onRetry }: { company: string; problem: string | null; onRetry(): void }) {
  return (
    <div className="letter letter-coming">
      {problem ? (
        <div role="alert">
          <p>{problem}</p>
          <button type="button" className="side-button" onClick={onRetry}>
            Try again
          </button>
        </div>
      ) : (
        <p role="status">{company} is writing the letter…</p>
      )}
    </div>
  );
}
