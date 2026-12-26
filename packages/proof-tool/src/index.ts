import origins from "../../../origins.json" with { type: "json" };
import { loadChecker, type Claim } from "../../checker/src/check.ts";
import { checkProofFile } from "../../protocol/src/proofFile.ts";
import type { ProofFileReport } from "../../protocol/src/proofFile.ts";
import { readSeals, type Seal } from "../../protocol/src/seals.ts";

export { loadChecker };
export type { Claim, ProofFileReport, Seal };

export interface Witness {
  name: string;
  /** Its address, without a path. It serves `/seals.json`. */
  origin: string;
}

/** The three sites that hold the fingerprints of the demo's companies. */
export const WITNESSES: Witness[] = [
  { name: "Fernleigh Library", origin: origins.live.library },
  { name: "The Dockside Courier", origin: origins.live.courier },
  { name: "Borrowers' Table", origin: origins.live.borrowers },
];

export interface Options {
  /** Sites to ask which fingerprints they hold. At least two of them must answer. */
  witnesses?: Witness[];
  /** What the witnesses hold, when you have it already. Then nothing is fetched. */
  held?: { name: string; seals: Seal[] }[];
}

let checker: Promise<(claim: Claim) => boolean> | null = null;

/** Checks a proof file. The file stays here: the witnesses are only asked for their public lists. */
export async function checkProof(file: string | object, { witnesses = WITNESSES, held }: Options = {}): Promise<ProofFileReport> {
  checker ??= ownChecker().catch((problem: unknown) => {
    checker = null;
    throw problem;
  });
  const holds = await checker;
  const text = typeof file === "string" ? file : JSON.stringify(file);
  return checkProofFile(text, { held: held ?? (await ask(witnesses)), proofHolds: async (claim) => holds(claim) });
}

async function ask(witnesses: Witness[]) {
  const lists = await Promise.allSettled(witnesses.map(({ origin }) => readSeals(origin, AbortSignal.timeout(10_000))));
  return lists.flatMap((list, index) => (list.status === "fulfilled" ? [{ name: witnesses[index]!.name, seals: list.value }] : []));
}

/** The checker stands beside this file. Node reads it, and a browser fetches it. */
async function ownChecker() {
  const address = new URL(/* @vite-ignore */ "./checker.wasm", import.meta.url);
  if (address.protocol !== "file:") return loadChecker(await (await fetch(address)).arrayBuffer());
  const { readFile } = await import("node:fs/promises");
  return loadChecker(await readFile(address));
}
