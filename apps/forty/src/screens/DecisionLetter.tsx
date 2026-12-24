import type { Letter } from "@forty/protocol";
import { takePrint } from "@forty/ui";
import { useLayoutEffect, useRef } from "react";
import { linesOf, longDate, SAID_ABOVE, type LineId } from "../words.ts";
import { keepPrint } from "./print.ts";

export interface DecisionLetterProps {
  letter: Letter;
  /** The lines the page points to now. */
  marked?: LineId[];
  /** True when the page points to the loan. */
  loanMarked?: boolean;
}

/** The company's letter, in the company's own voice. */
export function DecisionLetter({ letter, marked = [], loanMarked = false }: DecisionLetterProps) {
  const paper = useRef<HTMLElement>(null);
  const value = (id: string) => letter.facts.find((fact) => fact.id === id)!.value;
  const more = letter.facts.filter(({ id }) => !SAID_ABOVE.includes(id));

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
        You asked for{" "}
        <span className="pointed" data-on={loanMarked}>
          {value("amount")}
        </span>{" "}
        to buy a home for {value("price")}.
      </p>
      <p className="letter-answer">The answer is {letter.answer}.</p>
      <p>Decided by our AI, {letter.ai}, from your form.</p>
      <dl>
        {linesOf(letter.form).map(({ id, label, value }) => (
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
