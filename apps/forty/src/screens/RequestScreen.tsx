import { useSyncExternalStore } from "react";
import { ABOUT } from "../about.ts";
import { changeRequest, currentRequest, EMPTY_COMPANY, EMPTY_NAME, onRequest } from "../request.ts";
import { DECISIONS, requestLetter, WONDERS, type RequestDetails } from "../requestLetter.ts";
import { ABOUTS, PLACES, type AboutId, type PlaceId } from "../rights.ts";
import { shortName } from "../words.ts";
import { CopyButton } from "./CopyButton.tsx";
import { Expect } from "./Expect.tsx";
import { useLandingFocus } from "./useLandingFocus.ts";

export const useRequest = () => useSyncExternalStore(onRequest, currentRequest);

const YOURS: Record<string, string> = { neighbourhood: "Where I live" };

/** A letter that asks a company these questions directly, whether it has joined or not. The visitor sends it. */
export function RequestScreen({ request, onBack }: { request: RequestDetails; onBack(): void }) {
  const heading = useLandingFocus<HTMLHeadingElement>();
  const { company, person, place, about, wonders = [] } = request;
  const joined = ABOUT.companies.some(({ name }) => name === company);
  const text = requestLetter(request);
  const toggle = (fact: string) =>
    changeRequest({ wonders: wonders.includes(fact) ? wonders.filter((one) => one !== fact) : [...wonders, fact] });

  return (
    <section className="desk desk-letter desk-own" aria-labelledby="request">
      <div className="desk-words">
        <h1 id="request" tabIndex={-1} ref={heading}>
          {joined ? `Write to ${shortName(company)}` : "Got a real letter?"}
        </h1>
        <p className="lead">
          {joined
            ? "You can always ask in writing. This is the letter, and you send it yourself."
            : "This works today, with any company. If an AI said no to you, this letter asks why, and names the rule that helps you."}
        </p>
        {!joined && (
          <Choice
            legend="What was it about?"
            options={ABOUTS}
            chosen={about}
            mark="about"
            onChoose={(id: AboutId) => changeRequest({ about: id, decision: DECISIONS[id] })}
          />
        )}
        <Choice legend="Where do you live?" options={PLACES} chosen={place} mark="place" onChoose={(id: PlaceId) => changeRequest({ place: id })} />
        <div className="fields">
          <label>
            Who wrote to you?
            <input
              autoComplete="off"
              maxLength={80}
              placeholder="The company’s name"
              value={company === EMPTY_COMPANY ? "" : company}
              onChange={({ target }) =>
                changeRequest({ company: target.value || EMPTY_COMPANY, ...(joined && { decision: DECISIONS[about] }) })
              }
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
        <p className="stays-here">What you write here stays in your browser.</p>
      </div>
      <div className="desk-sheets">
        <Expect place={place} about={about} />
        <article className="letter letter-reply" aria-label={`Your letter to ${company}`}>
          <pre data-request>{text}</pre>
        </article>
      </div>
    </section>
  );
}

interface ChoiceProps<Id extends string> {
  legend: string;
  options: Record<Id, string>;
  chosen: Id;
  mark: string;
  onChoose(id: Id): void;
}

function Choice<Id extends string>({ legend, options, chosen, mark, onChoose }: ChoiceProps<Id>) {
  return (
    <fieldset className="choices" data-choice={mark}>
      <legend>{legend}</legend>
      {(Object.entries(options) as [Id, string][]).map(([id, label]) => (
        <button key={id} type="button" data-choose={id} aria-pressed={id === chosen} onClick={() => onChoose(id)}>
          {label}
        </button>
      ))}
    </fieldset>
  );
}
