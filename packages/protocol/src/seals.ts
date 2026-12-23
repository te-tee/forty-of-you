/** One sealed fingerprint a company lodged with a witness, as the witness publishes it. */
export interface Seal {
  company: string;
  /** The AI's name. */
  ai: string;
  fingerprint: string;
  /** The public half of the key the company signs its letters with. */
  letterKey: string;
  /** ISO date and time. */
  lodgedAt: string;
}

/** Reads the public list of a witness: this site's own, or another's when given its address. */
export async function readSeals(origin = "", signal?: AbortSignal): Promise<Seal[]> {
  const response = await fetch(`${origin}/seals.json`, { cache: "no-cache", signal: signal ?? null });
  if (!response.ok) throw new Error(`The list of seals answered ${response.status}.`);
  return ((await response.json()) as { seals: Seal[] }).seals;
}
