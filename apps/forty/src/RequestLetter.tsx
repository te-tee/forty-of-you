import { useState, useSyncExternalStore } from "react";
import { currentRequest, onRequest, openRequest } from "./request.ts";
import { PLACES, requestLetter, SOURCES, type PlaceId } from "./requestLetter.ts";

/** A letter that asks a company these questions directly. The visitor copies it and sends it. */
export function RequestLetter() {
  const request = useSyncExternalStore(onRequest, currentRequest);
  const [copied, setCopied] = useState(false);
  if (!request) {
    return (
      <section aria-labelledby="request">
        <h2 id="request">When a company will not answer</h2>
        <p>You can still ask it yourself. This page writes the letter, and you send it.</p>
        <button type="button" data-do="write-request" onClick={() => openRequest("eu")}>
          Write the letter
        </button>
      </section>
    );
  }
  const text = requestLetter(request);
  const source = SOURCES[request.place];
  const copy = () => {
    navigator.clipboard.writeText(text).then(
      () => setCopied(true),
      () => setCopied(false),
    );
  };
  return (
    <section aria-labelledby="request">
      <h2 id="request">Your letter to {request.company}</h2>
      <div className="letters" role="group" aria-label="Where you live">
        {Object.entries(PLACES).map(([place, label]) => (
          <button
            key={place}
            type="button"
            aria-pressed={place === request.place}
            onClick={() => {
              setCopied(false);
              openRequest(place as PlaceId, request.company);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <pre className="request-text" data-request>
        {text}
      </pre>
      <button type="button" onClick={copy}>
        {copied ? "Copied" : "Copy the letter"}
      </button>
      <p>
        This is not legal advice.{" "}
        {source && (
          <a href={source.url} target="_blank" rel="noreferrer">
            {source.label}
          </a>
        )}
      </p>
    </section>
  );
}
