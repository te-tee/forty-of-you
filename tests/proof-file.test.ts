import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { loadChecker, type Claim } from "../packages/checker/src/check.ts";
import { checkProofFile, readLetter, type Held, type ProofFile } from "../packages/protocol/src/index.ts";

// The example on the page: Kenya's letter from Wrenfield's live AI, and what the three live witnesses hold.
const text = readFileSync("apps/forty/public/example-proof.json", "utf8");
const file: ProofFile = JSON.parse(text);
const held: Held[] = ["library", "courier", "borrowers"].map((name) => ({
  name,
  seals: JSON.parse(readFileSync(`apps/${name}/public/seals.json`, "utf8")).seals,
}));

let holds: (claim: Claim) => boolean;
beforeAll(async () => {
  holds = await loadChecker(readFileSync("packages/checker/checker.wasm"));
});
const check = (input: unknown, by = held) =>
  checkProofFile(typeof input === "string" ? input : JSON.stringify(input), { held: by, proofHolds: async (claim) => holds(claim) });

describe("a proof file", () => {
  it("lets anyone check all eighty answers, and says what was different in each", async () => {
    const report = await check(text);
    if (report.outcome !== "holds") throw new Error(`It ended as ${report.outcome}.`);
    expect(report.steps.map(({ state }) => state)).toEqual(Array(5).fill("passed"));
    expect(report.versions).toHaveLength(80);
    const emily = report.versions.find(({ changes }) => changes.length === 1 && changes[0]!.to === "Emily");
    expect(emily).toMatchObject({ answer: "yes", changes: [{ label: "First name", from: "Kenya" }] });
  });

  it("fails when an answer, a version, the proof or the letter was changed", async () => {
    const turned = file.answers.slice(0, 5) + (file.answers[5] === "1" ? "0" : "1") + file.answers.slice(6);
    expect(await check({ ...file, answers: turned })).toMatchObject({ outcome: "fails", failed: "proof" });
    expect(await check({ ...file, versions: [file.versions[1], file.versions[0], ...file.versions.slice(2)] })).toMatchObject({ failed: "proof" });
    expect(await check({ ...file, proof: `A${file.proof.slice(1, -1)}A` })).toMatchObject({ failed: "proof" });
    const payload = file.letter.payload.replace('"answer":"no"', '"answer":"yes"');
    expect(payload).not.toBe(file.letter.payload);
    expect(await check({ ...file, letter: { ...file.letter, payload } })).toMatchObject({ failed: "letter" });
  });

  it("fails when a witness does not hold the fingerprint, or only since later", async () => {
    const { fingerprint } = readLetter(file.letter);
    const other = held[1]!.seals.filter((seal) => seal.fingerprint !== fingerprint);
    expect(await check(text, [held[0]!, { name: "courier", seals: other }])).toMatchObject({ failed: "seal" });
    const later = held[1]!.seals.map((seal) => ({ ...seal, lodgedAt: "2030-01-01T00:00:00Z" }));
    expect(await check(text, [held[0]!, { name: "courier", seals: later }])).toMatchObject({ failed: "seal" });
    expect(await check(text, [held[0]!])).toEqual({ outcome: "unreachable" });
  });

  it("turns away what is no proof file, without a crash", async () => {
    const odd = [
      "", "[]", "null", "{}", "not json", { ...file, kind: "other" }, { ...file, versions: file.versions.slice(1) },
      { ...file, versions: Array(80).fill(null) }, { ...file, versions: Array(80).fill({ shoe_size: 9 }) },
      { ...file, versions: Array(80).fill({ name: "nobody" }) }, { ...file, answers: "yes" }, { ...file, proof: "%" },
      { ...file, letter: { payload: "{}", signature: "" } },
    ];
    for (const input of odd) expect(await check(input), JSON.stringify(input).slice(0, 80)).toEqual({ outcome: "unreadable" });
  });
});
