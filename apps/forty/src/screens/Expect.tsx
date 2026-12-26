import { expectIn, PAGE, type Language } from "../realLetter.words.ts";
import type { AboutId, PlaceId } from "../rights.ts";

const DAY = 86_400_000;
/** English dates the way the rest of the page writes them. */
const inDays = (days: number, language: Language) =>
  new Date(Date.now() + days * DAY).toLocaleDateString(language === "en" ? "en-GB" : language, { day: "numeric", month: "long", year: "numeric" });

/** What someone can expect from their own letter: what they are owed, by when, and where to go next. */
export function Expect({ place, about, language }: { place: PlaceId; about: AboutId; language: Language }) {
  const { rules, answer, next } = expectIn(language, place, about);
  const words = PAGE[language].expect;
  return (
    <section className="expect" aria-labelledby="expect" aria-live="polite">
      <h2 id="expect">{words.title}</h2>
      <dl>
        <div>
          <dt>{words.ask}</dt>
          {rules.map(({ gives, source }) => (
            <dd key={source.url}>
              {gives}{" "}
              <a href={source.url} target="_blank" rel="noreferrer">
                {source.label}
              </a>
            </dd>
          ))}
          {!rules.length && <dd>{words.noRule}</dd>}
        </div>
        <div>
          <dt>{words.by}</dt>
          <dd>
            <b>{inDays(answer.days, language)}</b>
            {words.today}{" "}
            {answer.ruled ? words.ruled : words.notRuled}
          </dd>
        </div>
        <div>
          <dt>{words.silent}</dt>
          <dd>
            {next ? (
              <>
                {next.text}{" "}
                <a href={next.url} target="_blank" rel="noreferrer">
                  {next.label}
                </a>
              </>
            ) : (
              words.noNext
            )}
          </dd>
        </div>
      </dl>
      <p>{words.advice}</p>
    </section>
  );
}
