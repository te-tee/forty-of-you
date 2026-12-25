import { rightsFor, type AboutId, type PlaceId } from "../rights.ts";

const DAY = 86_400_000;
const inDays = (days: number) =>
  new Date(Date.now() + days * DAY).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** What someone can expect from their own letter: what they are owed, by when, and where to go next. */
export function Expect({ place, about }: { place: PlaceId; about: AboutId }) {
  const { rules, answer, next } = rightsFor(place, about);
  return (
    <section className="expect" aria-labelledby="expect" aria-live="polite">
      <h2 id="expect">What you can expect</h2>
      <dl>
        <div>
          <dt>What you can ask for</dt>
          {rules.map(({ gives, source }) => (
            <dd key={source.url}>
              {gives}{" "}
              <a href={source.url} target="_blank" rel="noreferrer">
                {source.label}
              </a>
            </dd>
          ))}
          {!rules.length && <dd>We have not found a rule for this one. The letter asks them which one holds.</dd>}
        </div>
        <div>
          <dt>An answer by</dt>
          <dd>
            <b>{inDays(answer.days)}</b>, if you send it today.{" "}
            {answer.ruled ? "The rule sets that time, and they can ask for more." : "No rule we know sets a time, so the letter does."}
          </dd>
        </div>
        <div>
          <dt>If they don’t answer</dt>
          <dd>
            {next ? (
              <>
                {next.text}{" "}
                <a href={next.url} target="_blank" rel="noreferrer">
                  {next.label}
                </a>
              </>
            ) : (
              "Write once more. After that, a free legal advice centre near you can help."
            )}
          </dd>
        </div>
      </dl>
      <p>This is not legal advice. We read each rule on the page it links to, in December 2026.</p>
    </section>
  );
}
