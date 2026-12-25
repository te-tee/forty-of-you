import { ABOUT } from "./about.ts";
import { companyCalled } from "@forty/protocol";
import { currentJourney } from "./journey.ts";
import { DECISIONS, type RequestDetails } from "./requestLetter.ts";
import { likelyPlace, type AboutId, type PlaceId } from "./rights.ts";

let request: RequestDetails | null = null;
const listeners = new Set<() => void>();

export const EMPTY_COMPANY = "team";
export const EMPTY_NAME = "[your name]";

export const currentRequest = () => request;
export function onRequest(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function go(next: RequestDetails | null) {
  request = next;
  for (const listener of listeners) listener();
}

export interface RequestTo {
  /** The company's name. Left out, it is the one that wrote the open letter. */
  company?: string;
  place?: PlaceId;
  about?: AboutId;
}

/** Writes the request letter from the open decision letter, or for another company. */
export function openRequest({ company, place = placeHere(), about }: RequestTo = {}): RequestDetails {
  const { letter } = currentJourney();
  // Asking another company says nothing about the open letter.
  const known = letter && (!company || company === letter.company) ? letter : null;
  const subject = known ? ABOUT.companies.find(({ name }) => name === known.company)!.about : (about ?? "loan");
  const written: RequestDetails = {
    place,
    about: subject,
    company: company ?? letter?.company ?? EMPTY_COMPANY,
    person: known?.person ?? EMPTY_NAME,
    decision: known ? `your decision on my ${companyCalled(known.company).application}, ${known.id}` : DECISIONS[subject],
  };
  go(written);
  return written;
}

/** A letter to a real company, which has not joined. */
export const openRealLetter = () => openRequest({ company: EMPTY_COMPANY });

const placeHere = () => likelyPlace(Intl.DateTimeFormat().resolvedOptions().timeZone, navigator.language);

/** Changes the letter that is being written. */
export function changeRequest(changes: Partial<RequestDetails>): void {
  if (request) go({ ...request, ...changes });
}

export function closeRequest(): void {
  go(null);
}
