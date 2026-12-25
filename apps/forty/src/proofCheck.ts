import { ProofChecker } from "@forty/checker";
import { checkProofFile, type ProofFile, type ProofFileReport } from "@forty/protocol";
import { ABOUT } from "./about.ts";
import { directly } from "./check/asker.ts";

/** A proof file from Wrenfield's live server, for someone who has none yet. */
const EXAMPLE = "/example-proof.json";

let checker: ProofChecker | null = null;
/** Starts loading the checker, so that it is there when a file comes. */
export const getReady = () => (checker ??= new ProofChecker());

/** Checks a proof file in this browser. The file itself goes nowhere: the witnesses are only asked what they hold. */
export async function checkFile(text: string): Promise<ProofFileReport> {
  const places = ABOUT.witnesses.map(({ name, page }) => ({ name, origin: page }));
  const seals = await directly.seals(places, places[0]!);
  const held = seals.flatMap((list, index) => (list ? [{ name: places[index]!.name, seals: list }] : []));
  try {
    return await checkProofFile(text, { held, proofHolds: async (claim) => (await getReady().check(claim)).holds });
  } catch {
    // The checker did not run. That says nothing about the file.
    checker = null;
    return { outcome: "unreachable" };
  }
}

export async function exampleFile(): Promise<string> {
  const response = await fetch(EXAMPLE);
  if (!response.ok) throw new Error("The example is missing.");
  return response.text();
}

/** The same file with one answer turned around, to see what the check says then. */
export function withOneAnswerTurned(text: string, index: number): string {
  const file = JSON.parse(text) as ProofFile;
  const turned = file.answers[index + 1] === "1" ? "0" : "1";
  return JSON.stringify({ ...file, answers: file.answers.slice(0, index + 1) + turned + file.answers.slice(index + 2) });
}

/** Gives the visitor the proof as a file of their own. */
export function saveProof(file: ProofFile, letter: string): void {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(file)], { type: "application/json" }));
  link.download = `proof-${letter}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1_000);
}
