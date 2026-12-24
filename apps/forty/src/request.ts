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
  const other = company && company !== letter?.company;
  const written: RequestDetails = {
    place,
    company: company ?? letter?.company ?? "team",
    person: other || !letter ? "[your name]" : letter.person,
    decision: other || !letter ? "your decision on my application" : `your decision on my loan application, ${letter.id}`,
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
