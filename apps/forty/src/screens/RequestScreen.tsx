import { listed } from "@forty/protocol";
import { useSyncExternalStore } from "react";
import { ABOUT } from "../about.ts";
import { changeRequest, currentRequest, onRequest } from "../request.ts";
import { PLACES, requestLetter, sourceOf, WONDERS, type PlaceId, type RequestDetails } from "../requestLetter.ts";
import { shortName } from "../words.ts";
import { CopyButton } from "./CopyButton.tsx";
import { LetterTabs } from "./LetterTabs.tsx";
import { useLandingFocus } from "./useLandingFocus.ts";
import { WhoDecided } from "./WhoDecided.tsx";

export const useRequest = () => useSyncExternalStore(onRequest, currentRequest);

const YOURS: Record<string, string> = { neighbourhood: "Where I live" };
const EMPTY_NAME = "[your name]";

export interface RequestScreenProps {
  request: RequestDetails;
  onBack(): void;
  onOpen(sample: string): void;
  /** Opens the form of a company that has joined. */
  onCompany(id: string): void;
}

/** A letter that asks a company these questions directly. The visitor copies it and sends it. */
export function RequestScreen({ request, onBack, onOpen, onCompany }: RequestScreenProps) {
  const heading = useLandingFocus<HTMLHeadingElement>();
  const { company, person, place, wonders = [] } = request;
  const joined = ABOUT.companies.some(({ name }) => name === company);
  const text = requestLetter(request);
  const source = sourceOf(request);
  const toggle = (fact: string) =>
    changeRequest({ wonders: wonders.includes(fact) ? wonders.filter((one) => one !== fact) : [...wonders, fact] });

  return (
    <section className="desk desk-letter desk-own" aria-labelledby="request">
      <div className="desk-words">
        <h1 id="request" tabIndex={-1} ref={heading}>
          {joined ? `Write to ${shortName(company)}` : "Your own letter"}
        </h1>
        <p className="lead">
          {joined
            ? "You can always ask in writing. This is the letter, and you send it yourself."
            : `Only a company that has joined can be asked on this page, and so far those are ${listed(ABOUT.companies.map(({ name }) => shortName(name)))}. For any other, this letter asks them, and you send it yourself.`}
        </p>
        {!joined && <WhoDecided company={null} onCompany={onCompany} onOther={() => {}} />}
        <div className="fields">
          <label>
            Who wrote to you?
            <input
              autoComplete="off"
              maxLength={80}
              placeholder="The company’s name"
              value={company === "team" ? "" : company}
              onChange={({ target }) => changeRequest({ company: target.value || "team", ...(joined && { decision: "your decision on my application", credit: null }) })}
            />
          </label>
          <label>
            Your name
            <input
              autoComplete="name"
              maxLength={80}
              value={person === EMPTY_NAME ? "" : person}
              onChange={({ target }) => changeRequest({ person: target.value || EMPTY_NAME })}
            />
          </label>
        </div>
        <fieldset className="choices">
          <legend>Where do you live?</legend>
          {Object.entries(PLACES).map(([id, label]) => (
            <button key={id} type="button" aria-pressed={id === place} onClick={() => changeRequest({ place: id as PlaceId })}>
              {label}
            </button>
          ))}
        </fieldset>
        <fieldset className="choices">
          <legend>What do you wonder about?</legend>
          {WONDERS.map((fact) => (
            <button key={fact} type="button" aria-pressed={wonders.includes(fact)} onClick={() => toggle(fact)}>
              {YOURS[fact] ?? `My ${fact}`}
            </button>
          ))}
        </fieldset>
        <div className="buttons">
          <CopyButton text={text} />
          <button type="button" className="side-button" onClick={() => print()}>
            Print it
          </button>
          <button type="button" className="side-button" data-do="back" onClick={onBack}>
            Back
          </button>
        </div>
      </div>
      <div className="desk-sheets">
        <LetterTabs person={null} onOpen={onOpen} onOwn={() => {}} />
        <article className="letter letter-reply" aria-label={`Your letter to ${company}`}>
          <pre data-request>{text}</pre>
        </article>
        <p className="letter-law">
          This is not legal advice.{" "}
          {source && (
            <a href={source.url} target="_blank" rel="noreferrer">
              {source.label}
            </a>
          )}
        </p>
      </div>
    </section>
  );
}
