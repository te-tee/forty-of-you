import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { loadChecker, type Claim } from "./check.ts";

const recorded = JSON.parse(readFileSync(new URL("./recorded-proof.json", import.meta.url), "utf8"));
const honest: Claim = {
  fingerprint: recorded.fingerprint,
  rows: recorded.rows,
  answers: [...recorded.answers].map((answer) => answer === "1"),
  proof: new Uint8Array(Buffer.from(recorded.proof, "base64url")),
};

describe("the proof checker", () => {
  let holds: (claim: Claim) => boolean;
  beforeAll(async () => {
    holds = await loadChecker(readFileSync(new URL("../checker.wasm", import.meta.url)));
  });

  it("accepts an honest proof", () => {
    expect(holds(honest)).toBe(true);
  });

  it("notices one answer turned around", () => {
    for (const turned of [0, 1, 40, 41, 80]) {
      const answers = honest.answers.map((answer, index) => (index === turned ? !answer : answer));
      expect(holds({ ...honest, answers })).toBe(false);
    }
  });

  it("notices another AI, another person and a changed proof", () => {
    const first = honest.fingerprint.startsWith("0") ? "1" : "0";
    expect(holds({ ...honest, fingerprint: first + honest.fingerprint.slice(1) })).toBe(false);

    const rows = honest.rows.map((row) => [...row]);
    rows[40]![0] = rows[40]![0]! === 256 ? 255 : rows[40]![0]! + 1;
    expect(holds({ ...honest, rows })).toBe(false);

    for (const at of [0, 1_000, honest.proof.length - 1]) {
      const proof = honest.proof.slice();
      proof[at]! ^= 1;
      expect(holds({ ...honest, proof })).toBe(false);
    }
  });

  it("turns away what is not a proof at all", () => {
    expect(holds({ ...honest, proof: new Uint8Array() })).toBe(false);
    expect(holds({ ...honest, proof: honest.proof.slice(0, 100) })).toBe(false);
    expect(holds({ ...honest, proof: Uint8Array.from([...honest.proof, 0]) })).toBe(false);
    expect(holds({ ...honest, fingerprint: "not a fingerprint" })).toBe(false);
    expect(holds({ ...honest, rows: honest.rows.slice(1) })).toBe(false);
    expect(holds({ ...honest, rows: [honest.rows[0]!.map((fact) => fact + 65_536), ...honest.rows.slice(1)] })).toBe(false);
    // And it still works afterwards.
    expect(holds(honest)).toBe(true);
  });
});
