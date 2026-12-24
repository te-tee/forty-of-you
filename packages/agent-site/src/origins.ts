import origins from "../../../origins.json" with { type: "json" };

export const SITES = ["forty", "lender", "agency", "library", "courier", "borrowers"] as const;
export type SiteName = (typeof SITES)[number];
export type Origins = Record<SiteName, string>;

/**
 * The address of each site. A Vercel production build uses the live addresses, and
 * `FORTY_ORIGINS=live` does the same elsewhere. Everything else runs on this computer.
 */
export function originsFor(where = whereItRuns()): Origins {
  return origins[where];
}

export function whereItRuns(): "local" | "live" {
  const where = process.env.FORTY_ORIGINS ?? (process.env.VERCEL ? "live" : "local");
  if (where !== "local" && where !== "live") throw new Error(`FORTY_ORIGINS must be "local" or "live", not "${where}".`);
  return where;
}
