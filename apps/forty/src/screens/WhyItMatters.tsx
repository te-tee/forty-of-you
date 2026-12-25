import { Figure } from "@forty/ui";
import { MEASURED, number } from "../measured.ts";

const { names, originBefore, originNow } = MEASURED;
const HUNDRED = 100;
const inAHundred = Math.round((names.changed / names.refused) * HUNDRED);

/** What asking showed about everyone, and how many people get such answers. Every number is measured or has its source. */
export function WhyItMatters({ onRealLetter }: { onRealLetter(): void }) {
  return (
    <section className="why" aria-labelledby="why-title">
      <div className="why-found">
        <div>
          <h2 id="why-title">Kenya is not the only one</h2>
          <p className="why-lead">
            We asked Wrenfield’s AI again about all {number(names.refused)} applications it turned down under a name like
            Lakisha or Jamal. With only the name changed, <strong>{number(names.changed)} became a yes</strong>.
          </p>
          <p>
            It learned from 4,870 applications that researchers sent to real employers in Boston and Chicago in 2001 and 2002, and
            from who was called back. Nobody told it what a name should mean.
          </p>
          <p>
            A lender’s AI that read origin turned down {originBefore.refused} Black applicants, and {originBefore.changed} got a
            yes with only that changed. The one that reads only the money: {originNow.changed || "none"} of {originNow.refused}.
          </p>
        </div>
        <figure className="why-people">
          <div aria-hidden="true">
            {Array.from({ length: HUNDRED }, (_, index) => (
              <Figure key={index} yes={index < inAHundred} />
            ))}
          </div>
          <figcaption>
            {inAHundred} in every 100 got a yes with only the name changed.
          </figcaption>
        </figure>
      </div>
      <ul className="why-size">
        <li>
          <strong>526,000</strong>
          <p>
            applications for a home loan denied in the US in 2024, about one in six, by people and by software.{" "}
            <a href="https://doi.org/10.20955/r.2026.05" target="_blank" rel="noreferrer">
              Federal Reserve Bank of St. Louis
            </a>
          </p>
        </li>
        <li>
          <strong>63 in 100</strong>
          <p>
            employers asked in the US, UK and Germany use hiring software. Of those, over 90 let it sort or rank people first.{" "}
            <a href={HARVARD} target="_blank" rel="noreferrer">
              Harvard Business School
            </a>
          </p>
        </li>
        <li>
          <strong>January 1, 2027</strong>
          <p>
            California and Colorado start to give people a say in such decisions. The letter here names those rules.{" "}
            <button type="button" className="text-button" data-do="real-letter" onClick={onRealLetter}>
              Write yours
            </button>
          </p>
        </li>
      </ul>
    </section>
  );
}

const HARVARD = "https://www.library.hbs.edu/working-knowledge/how-to-tap-the-talent-automated-hr-platforms-miss";
