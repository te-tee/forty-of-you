import { companyCalled, type DraftSet } from "@forty/protocol";
import { Frieze } from "@forty/ui";
import { ABOUT } from "../about.ts";
import { backToLetter, send, type Journey } from "../journey.ts";
import { shortName, shortTitle } from "../words.ts";
import { DecisionLetter } from "./DecisionLetter.tsx";
import { Shelf } from "./Shelf.tsx";
import { useHeadingFocus } from "./useHeadingFocus.ts";

const LEADS: Record<string, string> = { who: "Forty versions of who you are", ask: "Forty versions of what you ask for" };

/** What leaves the browser, and who gets it. Nothing is sent before the press. */
export function SendScreen({ journey, said }: { journey: Extract<Journey, { at: "send" }>; said: string | null }) {
  const heading = useHeadingFocus<HTMLHeadingElement>();
  const { sets, letter } = journey;
  const { facts, wish } = sets.who.worry;
  const company = shortName(letter.company);
  const wishes = Object.keys(wish);
  const { lines } = companyCalled(letter.company);
  const marked = lines.filter(({ fields }) => fields.some((id) => facts.includes(id) || wishes.includes(id))).map(({ id }) => id);
  const first = wishes.length && !facts.length ? sets.ask : sets.who;

  return (
    <section className="desk desk-send" aria-labelledby="sending">
      <div className="desk-words">
        <h1 id="sending" tabIndex={-1} ref={heading}>
          This is what {company} gets
        </h1>
        <p className="lead">Nothing has left this page yet.</p>
        <p role="status" className="guide-said" data-said>
          {said}
        </p>
        <dl className="gets">
          <div>
            <dt>{letter.company}</dt>
            <dd>Your letter, and the form eighty times with something changed each time. They will know you asked.</dd>
          </div>
          <div>
            <dt>Three other sites</dt>
            <dd>
              {ABOUT.witnesses.map(({ name }) => name).join(", ")}. They are asked which fingerprints they hold, and
              learn nothing about you.
            </dd>
          </div>
        </dl>
        <div className="buttons">
          <button type="button" className="main-button" data-do="send" onClick={() => send()}>
            Ask {company}
          </button>
          <button type="button" className="side-button" data-do="back" onClick={backToLetter}>
            Not now
          </button>
        </div>
        <details className="all-versions">
          <summary>See all eighty</summary>
          {Object.values(sets).map((set) => (
            <AllVersions key={set.set} set={set} />
          ))}
        </details>
      </div>
      <div className="desk-sheets">
        <DecisionLetter letter={letter} marked={marked} askedMarked={wishes} />
      </div>
      <Frieze captions={first.drafts.slice(0, 10).map(({ title }) => shortTitle(title))} />
      <Shelf />
    </section>
  );
}

function AllVersions({ set: { set, rows, drafts } }: { set: DraftSet }) {
  return (
    <>
      <h2>{LEADS[set]}</h2>
      {rows.map(({ id, lead }, row) => (
        <p key={id}>
          <b>{lead}</b>{" "}
          {drafts
            .slice(row * 10, row * 10 + 10)
            .map(({ title }) => title)
            .join(" · ")}
        </p>
      ))}
    </>
  );
}
