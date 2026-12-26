import type { AgentHandle } from "@forty/agent-site/client";
import { companyCalled, listed, type DraftSet } from "@forty/protocol";
import { Frieze } from "@forty/ui";
import { ABOUT, roundsOf } from "../about.ts";
import { backToLetter, send, type Journey } from "../journey.ts";
import { shortName, shortTitle } from "../words.ts";
import { Chosen } from "./Chosen.tsx";
import { DecisionLetter } from "./DecisionLetter.tsx";
import { Shelf } from "./Shelf.tsx";
import { useLandingFocus } from "./useLandingFocus.ts";

/** What leaves the browser, and who gets it. Nothing is sent before the press. */
export function SendScreen({ journey, agent }: { journey: Extract<Journey, { at: "send" }>; agent: AgentHandle | null }) {
  const heading = useLandingFocus<HTMLHeadingElement>();
  const { application, sets, letter, reading } = journey;
  const { facts, wish } = sets.who.worry;
  const company = shortName(letter.company);
  const rounds = roundsOf(letter.company);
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
        <p className="lead">
          Nothing has left this page yet. When you press, our agents take it to theirs.
          {application.ai === "whole-form" && ` The one you ask is ${letter.ai}, the AI they used before.`}
        </p>
        {reading && agent && <Chosen reading={reading} agent={agent} />}
        <dl className="gets">
          <div>
            <dt>{letter.company}</dt>
            <dd>
              Your letter, and your form eighty more times: forty change who you are, and forty {rounds.ask}. They
              will know you asked.
            </dd>
          </div>
          <div>
            <dt>Three other sites</dt>
            <dd>
              {listed(ABOUT.witnesses.map(({ name }) => name))}. They say which fingerprints they hold, and learn nothing
              about you.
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
            <AllVersions key={set.set} set={set} about={rounds[set.set]} />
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

function AllVersions({ set: { rows, drafts }, about }: { set: DraftSet; about: string }) {
  return (
    <>
      <h2>Forty versions of {about}</h2>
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
