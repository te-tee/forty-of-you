import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import origins from "../origins.json" with { type: "json" };
import { COMPANIES } from "../packages/protocol/src/index.ts";
// @ts-expect-error: a plain script, shared with the local server
import { serveSite } from "../scripts/serve.mjs";

// The visitor's own form, against the companies' real servers.
vi.stubGlobal("__SITE__", "forty");
vi.stubGlobal("__ORIGINS__", origins.local);
const { currentJourney, openOwn, startingForm } = await import("../apps/forty/src/journey.ts");

let servers: { close(): void }[] = [];
beforeAll(async () => {
  servers = await Promise.all(["lender", "agency"].map(serveSite));
}, 30_000);
afterAll(() => servers.forEach((server) => server.close()));

describe("a visitor's own form", () => {
  it.each(COMPANIES.map((company) => [company.name, company] as const))("gets a signed letter from %s", async (name, company) => {
    const form = { ...startingForm(company), ...(company.id === "quillbrook" ? { amount: 90_000 } : { experience: 21 }) };
    expect(await openOwn(company.id, "  Ada Example ", form)).toEqual({});
    const { application, letter } = currentJourney();
    expect(application).toEqual({ id: "own", company: company.id, person: "Ada Example", form });
    expect(letter).toMatchObject({ company: name, person: "Ada Example", form });
    expect(letter!.id).toMatch(new RegExp(`^${company.mark}-[0-9A-F]{8}$`));
  });

  it("is not sent while anything on it is wrong, and says what", async () => {
    const before = currentJourney();
    const form = { ...startingForm(COMPANIES[0]!), income: 0, origin: "somewhere" };
    expect(await openOwn("quillbrook", " ", form)).toEqual({
      person: "Enter a name for the letter. It can be made up.",
      income: "Enter $100 to $1,000,000.",
      origin: "Choose one.",
    });
    expect(currentJourney()).toBe(before);
  });
});
