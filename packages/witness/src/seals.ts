/** One sealed fingerprint a company lodged with this witness. */
export interface Seal {
  company: string;
  fingerprint: string;
  lodgedAt: string;
}

/** Reads this witness's own public list. */
export async function readSeals(): Promise<Seal[]> {
  const response = await fetch("/seals.json", { cache: "no-cache" });
  if (!response.ok) throw new Error(`The list of seals answered ${response.status}.`);
  return ((await response.json()) as { seals: Seal[] }).seals;
}
