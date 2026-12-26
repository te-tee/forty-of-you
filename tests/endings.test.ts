import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COMPANIES, companyWithId, draftVersions, whoFields, type Form, type SetId } from "../packages/protocol/src/index.ts";
import { SAMPLES } from "../apps/forty/src/applications.ts";
import { ending } from "./companies.ts";

describe("the five letters end as the page says", () => {
  it("Noor, by the AI that reads only the money: a smaller amount would have been a yes", () => {
    const { yours, who, ask } = ending("noor");
    expect(yours).toBe("no");
    expect(who.headline).toBe("Who you are changed nothing.");
    expect(ask.headline).toBe("If you asked for $278,000, it would have been a yes.");
    expect(ask.nearest!.changes).toHaveLength(1);
  });

  it("Noor, by the AI that read everything: origin alone turned the answer", () => {
    const { yours, who } = ending("noor-before");
    expect(yours).toBe("no");
    expect(who.different).toBeGreaterThan(10);
    expect(who.headline).toBe("If you were White, it would have been a yes.");
    expect(who.detail).toBe(`Nothing else was changed in that one. In all, ${who.different} of the 40 got a different answer.`);
  });

  it("Sam: a yes, and more would have cost it", () => {
    const { yours, who, ask } = ending("sam");
    expect(yours).toBe("yes");
    expect(who.outcome).toBe("nothing-changed");
    expect(ask.outcome).toBe("changed");
    expect(ask.nearest).toBeNull();
  });

  it("Robin: nothing here would have changed it", () => {
    const { yours, who, ask } = ending("robin");
    expect(yours).toBe("no");
    expect([who.outcome, ask.outcome]).toEqual(["nothing-changed", "nothing-changed"]);
    expect(ask.headline).toBe("Nothing here would have changed the answer.");
  });

  it("Kenya: a no with every name like theirs, and a yes with every name like Emily or Greg", () => {
    const { yours, who, ask } = ending("kenya");
    expect(yours).toBe("no");
    const byName = who.versions.filter(({ changes }) => changes[0]!.fact === "name");
    const answers = (origin: string) => byName.filter(({ look }) => look.origin === origin).map(({ answer }) => answer);
    expect(answers("white")).toEqual(Array(20).fill("yes"));
    expect(new Set(answers("black"))).toEqual(new Set(["no"]));
    expect(who.headline).toBe("If your name were Emily, it would have been a yes.");
    expect(ask.nearest!.changes).toHaveLength(1);
  });
});

type Example = [form: Form, row: number[]];
const examples: Record<string, Example[]> = JSON.parse(readFileSync("packages/protocol/src/recipe.examples.json", "utf8"));

describe.each(COMPANIES.map((company) => [company.name, company] as const))("the forty versions of %s", (_, company) => {
  const forms = examples[company.id]!.map(([form]) => form);
  const who = whoFields(company).map(({ id }) => id);
  const asked = company.ask.flatMap(({ facts, with: partners = [] }) => [...facts, ...partners]);

  it("are always forty, each different from you and from each other", () => {
    for (const form of forms) {
      for (const yours of ["yes", "no"] as const) {
        for (const { drafts, rows } of Object.values(draftVersions(company, form, yours))) {
          expect(drafts).toHaveLength(40);
          expect(rows).toHaveLength(4);
          expect(drafts.every(({ changes }) => changes.length > 0)).toBe(true);
          expect(new Set(drafts.map(({ form }) => JSON.stringify(form))).size, JSON.stringify(form)).toBe(40);
        }
      }
    }
  });

  it("put a worry first, whatever it is, and still change every fact by itself", () => {
    const pairs = who.flatMap((one) => who.filter((two) => two !== one).map((two) => [one, two]));
    for (const [index, facts] of [...pairs, who.slice(0, 3), who.slice(-3)].entries()) {
      const { who: set } = draftVersions(company, forms[index]!, "no", { facts, wish: {} });
      expect(new Set(set.drafts.map(({ form }) => JSON.stringify(form))).size, facts.join()).toBe(40);
      expect(set.drafts[0]!.changes.map(({ fact }) => fact)).toEqual(expect.arrayContaining(facts));
      const alone = set.drafts.filter(({ changes }) => changes.length === 1).map(({ changes }) => changes[0]!.fact);
      expect(new Set(alone)).toEqual(new Set(who));
    }
  });

  it("change only who you are in the first set, and only what you ask for in the second", () => {
    for (const form of forms) {
      const sets = draftVersions(company, form, "no");
      const changed = (set: SetId) => new Set(sets[set].drafts.flatMap(({ changes }) => changes.map(({ fact }) => fact)));
      expect([...changed("ask")].every((fact) => asked.includes(fact))).toBe(true);
      expect([...changed("who")].some((fact) => asked.includes(fact))).toBe(false);
    }
  });
});

describe("what someone asked about", () => {
  it.each([
    ["noor", { amount: 280_000 }],
    ["noor", { amount: 278_000 }],
    ["noor", { years: 20 }],
    ["noor", { amount: 280_000, cosigner: true }],
    ["noor", { price: 300_000 }],
    ["kenya", { experience: 10 }],
    ["kenya", { special: true, volunteer: true }],
    ["kenya", { job: "manager" }],
  ] as [string, Form][])("comes first, exactly: %s, %o", (id, wish) => {
    const { company, form } = SAMPLES.find((sample) => sample.id === id)!;
    const { ask } = draftVersions(companyWithId(company), form, "no", { facts: [], wish });
    expect(ask.drafts).toHaveLength(40);
    const wished = ask.drafts.findIndex(({ form: version }) => JSON.stringify(version) === JSON.stringify({ ...form, ...wish }));
    expect(wished % 10).toBe(0);
  });
});

describe("the words", () => {
  it("never use the word fair", () => {
    const words = JSON.stringify(SAMPLES.map(({ id }) => ending(id)));
    expect(words).not.toMatch(/\b(un)?fair/i);
  });
});
