import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { applyTo, askCompany, type Parties, type Place } from "../apps/forty/src/check/ask.ts";
import type { Rehearsal } from "../apps/forty/src/check/company.ts";
import { SAMPLES } from "../apps/forty/src/applications.ts";
import { loadChecker, type Claim } from "../packages/checker/src/check.ts";
import { companyCalled, draftVersions, readLetter, type Letter, type Seal } from "../packages/protocol/src/index.ts";
// @ts-expect-error: a plain script, shared with the local server
import { serveSite } from "../scripts/serve.mjs";

// The whole journey against the companies' real servers and the real checker. Only the three
// witnesses are played by this test, so that it can also make them disagree or fall silent.
const PLACES: Record<string, Place> = {
  quillbrook: { name: "Quillbrook Home Loans", origin: "http://localhost:4200" },
  wrenfield: { name: "Wrenfield Staffing", origin: "http://localhost:4400" },
};
const WITNESSES = ["library", "courier", "borrowers"].map((name) => ({ name, origin: `https://${name}.test` }));
const partiesOf = (letter: Letter): Parties => ({
  company: Object.values(PLACES).find(({ name }) => name === letter.company)!,
  witnesses: WITNESSES,
});
const held: Seal[] = JSON.parse(readFileSync("packages/witness/test-seals.json", "utf8")).seals;

let lists: Record<string, Seal[] | null>;
const realFetch = globalThis.fetch;
vi.stubGlobal("fetch", (address: string, init?: RequestInit) => {
  const { hostname } = new URL(address);
  if (!hostname.endsWith(".test")) return realFetch(address, init);
  if (hostname === "busy.test") return Promise.resolve(Response.json({ message: "This letter has asked too often." }, { status: 429 }));
  const seals = lists[hostname.replace(".test", "")];
  return seals ? Promise.resolve(Response.json({ seals })) : Promise.reject(new TypeError("No answer."));
});

let servers: { close(): void }[] = [];
let checker: { check(claim: Claim): Promise<{ holds: boolean; ms: number }> };
const letters: Record<string, Letter> = {};

beforeAll(async () => {
  servers = await Promise.all(["lender", "agency"].map(serveSite));
  const holds = await loadChecker(readFileSync("packages/checker/checker.wasm"));
  checker = { check: async (claim) => ({ holds: holds(claim), ms: 0 }) };
  for (const { id, company, person, form, ai } of SAMPLES) letters[id] = await applyTo(PLACES[company]!, person, form, ai);
}, 30_000);
afterAll(() => servers.forEach((server) => server.close()));

function ask(letter: Letter, how: { rehearse?: Rehearsal; to?: Parties; holding?: typeof lists } = {}) {
  lists = { library: held, courier: held, borrowers: held, ...how.holding };
  const sets = draftVersions(companyCalled(letter.company), letter.form, letter.answer);
  return askCompany({ letter, sets, parties: how.to ?? partiesOf(letter), checker, ...(how.rehearse && { rehearse: how.rehearse }) });
}

describe("asking an honest company", () => {
  it.each(SAMPLES.map(({ id }) => id))("%s: all five checks pass and eighty answers come back", async (id) => {
    const report = await ask(letters[id]!);
    if (report.outcome !== "checked") throw new Error(`It ended as ${report.outcome}.`);
    expect(report.steps.map(({ state }) => state)).toEqual(Array(5).fill("passed"));
    expect(report.who.versions).toHaveLength(40);
    expect(report.ask.versions).toHaveLength(40);
    expect(JSON.stringify(report)).not.toMatch(/\b(un)?fair/i);
  });

  it("still works when one witness is silent", async () => {
    const report = await ask(letters["noor"]!, { holding: { courier: null } });
    expect(report.outcome).toBe("checked");
  });
});

describe("asking a company that cheats", () => {
  it.each(["kinder-ai", "turned-answer", "other-people"] as const)("catches %s, and shows no answers", async (rehearse) => {
    const report = await ask(letters["noor"]!, { rehearse });
    expect(report).toMatchObject({ outcome: "caught", failed: "proof" });
    expect(report).not.toHaveProperty("who");
  });

  it("says so when the company refuses", async () => {
    expect((await ask(letters["noor"]!, { rehearse: "refuse" })).outcome).toBe("refused");
  });

  it("catches a changed letter", async () => {
    const { signed } = letters["noor"]!;
    const changed = readLetter({ ...signed, payload: signed.payload.replace('"answer":"no"', '"answer":"yes"') });
    expect(await ask(changed)).toMatchObject({ outcome: "caught", failed: "letter" });
  });

  it("catches an AI that a witness does not hold", async () => {
    const other = held.map((seal) => ({ ...seal, fingerprint: "0".repeat(64) }));
    expect(await ask(letters["noor"]!, { holding: { library: other } })).toMatchObject({ outcome: "caught", failed: "seal" });
  });

  it("catches an AI that was sealed after the letter", async () => {
    const late = held.map((seal) => ({ ...seal, lodgedAt: "2099-01-01T00:00:00Z" }));
    const holding = { library: late, courier: late, borrowers: late };
    expect(await ask(letters["noor"]!, { holding })).toMatchObject({ outcome: "caught", failed: "seal" });
  });
});

describe("when a site is down", () => {
  it("blames nobody when the company does not answer", async () => {
    const to = { company: { name: "Quillbrook Home Loans", origin: "http://localhost:4999" }, witnesses: WITNESSES };
    expect((await ask(letters["noor"]!, { to })).outcome).toBe("unreachable");
  });

  it("blames nobody when a letter has had all of its questions for a day", async () => {
    const to = { company: { name: "Quillbrook Home Loans", origin: "https://busy.test" }, witnesses: WITNESSES };
    const report = await ask(letters["noor"]!, { to });
    expect(report).toMatchObject({ outcome: "unreachable", headline: "This letter has asked too often." });
  });

  it("asks nothing of the company when too few witnesses answer", async () => {
    const report = await ask(letters["noor"]!, { holding: { library: null, courier: null } });
    expect(report.outcome).toBe("unreachable");
  });
});
