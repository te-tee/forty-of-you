import type { AgentHandle } from "@forty/agent-site/client";
import { useState, useSyncExternalStore } from "react";
import { ABOUT } from "../about.ts";
import { LANGUAGES, letterLanguage, likelyLanguage, PAGE, realLetter, type Language } from "../realLetter.words.ts";
import { changeRequest, currentRequest, onRequest } from "../request.ts";
import { DECISIONS, EMPTY_COMPANY, EMPTY_NAME, WONDERS, type RequestDetails } from "../requestLetter.ts";
import type { AboutId, PlaceId } from "../rights.ts";
import { shortName } from "../words.ts";
import { CopyButton } from "./CopyButton.tsx";
import { Expect } from "./Expect.tsx";
import { PasteBox } from "./PasteBox.tsx";
import { useLandingFocus } from "./useLandingFocus.ts";

export const useRequest = () => useSyncExternalStore(onRequest, currentRequest);

/** A letter that asks a company these questions directly, whether it has joined or not. The visitor sends it. */
export function RequestScreen({ request, agent, onBack }: { request: RequestDetails; agent: AgentHandle | null; onBack(): void }) {
  const heading = useLandingFocus<HTMLHeadingElement>();
  const { company, person, place, about, wonders = [] } = request;
  const joined = ABOUT.companies.some(({ name }) => name === company);
  // The companies here are invented, and read English.
  const [chosen, setChosen] = useState<Language>(() => likelyLanguage(navigator.language));
  const language = joined ? "en" : chosen;
  const words = PAGE[language];
  const letterIn = letterLanguage(language, place);
  const text = realLetter(language, request);
  const toggle = (fact: string) =>
    changeRequest({ wonders: wonders.includes(fact) ? wonders.filter((one) => one !== fact) : [...wonders, fact] });

  return (
    <section className="desk desk-letter desk-own" aria-labelledby="request" lang={language}>
      <div className="desk-words">
        {!joined && (
          <div className="languages" role="group" aria-label="Language">
            {(Object.entries(LANGUAGES) as [Language, string][]).map(([id, name]) => (
              <button key={id} type="button" lang={id} data-language={id} aria-pressed={id === language} onClick={() => setChosen(id)}>
                {name}
              </button>
            ))}
          </div>
        )}
        <h1 id="request" tabIndex={-1} ref={heading}>
          {joined ? `Write to ${shortName(company)}` : words.title}
        </h1>
        <p className="lead">
          {joined
            ? "You can always ask in writing. This is the letter, and you send it yourself."
            : words.lead}
        </p>
        {!joined && <PasteBox agent={agent} words={words} />}
        {!joined && (
          <Choice
            legend={words.what}
            options={words.abouts}
            chosen={about}
            mark="about"
            onChoose={(id: AboutId) => changeRequest({ about: id, decision: DECISIONS[id] })}
          />
        )}
        <Choice legend={words.where} options={words.places} chosen={place} mark="place" onChoose={(id: PlaceId) => changeRequest({ place: id })} />
        <div className="fields">
          <label>
            {words.who}
            <input
              autoComplete="off"
              maxLength={80}
              placeholder={words.whoHint}
              value={company === EMPTY_COMPANY ? "" : company}
              onChange={({ target }) =>
                changeRequest({ company: target.value || EMPTY_COMPANY, ...(joined && { decision: DECISIONS[about] }) })
              }
            />
          </label>
          <label>
            {words.you}
            <input
              autoComplete="name"
              maxLength={80}
              value={person === EMPTY_NAME ? "" : person}
              onChange={({ target }) => changeRequest({ person: target.value || EMPTY_NAME })}
            />
          </label>
        </div>
        <fieldset className="choices">
          <legend>{words.wonder}</legend>
          {WONDERS.map((fact, index) => (
            <button key={fact} type="button" aria-pressed={wonders.includes(fact)} onClick={() => toggle(fact)}>
              {words.wonders[index]}
            </button>
          ))}
        </fieldset>
        <div className="buttons">
          <CopyButton text={text} words={words} />
          <button type="button" className="side-button" onClick={() => print()}>
            {words.print}
          </button>
          <button type="button" className="side-button" data-do="back" onClick={onBack}>
            {words.back}
          </button>
        </div>
        <p className="stays-here">{words.stays}</p>
      </div>
      <div className="desk-sheets">
        <Expect place={place} about={about} language={language} />
        {letterIn !== language && words.inEnglish && <p className="letter-language">{words.inEnglish}</p>}
        <article className="letter letter-reply" aria-label={`Your letter to ${company}`}>
          <pre data-request lang={letterIn}>{text}</pre>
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
