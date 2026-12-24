import { companyCalled } from "@forty/protocol";
import { currentJourney } from "./journey.ts";
import type { PlaceId, RequestDetails } from "./requestLetter.ts";

let request: RequestDetails | null = null;
const listeners = new Set<() => void>();

export const currentRequest = () => request;
export function onRequest(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function go(next: RequestDetails | null) {
  request = next;
  for (const listener of listeners) listener();
}

/** Writes the request letter from the open decision letter, or for another company. */
export function openRequest(place: PlaceId, company?: string): RequestDetails {
  const { letter } = currentJourney();
  // Asking another company says nothing about the open letter.
  const about = letter && (!company || company === letter.company) ? companyCalled(letter.company) : null;
  const written: RequestDetails = {
    place,
    company: company ?? letter?.company ?? "team",
    person: about && letter ? letter.person : "[your name]",
    decision: about && letter ? `your decision on my ${about.application}, ${letter.id}` : "your decision on my application",
    credit: about?.credit ?? null,
  };
  go(written);
  return written;
}

/** Changes the letter that is being written. */
export function changeRequest(changes: Partial<RequestDetails>): void {
  if (request) go({ ...request, ...changes });
}

export function closeRequest(): void {
  go(null);
}
