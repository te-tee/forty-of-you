import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COMPANIES } from "./companies.ts";
import { fieldOf, lookOf, problemsOn, type Form } from "./company.ts";
import { encode, monthlyHomeCost } from "./recipe.ts";

// The companies' servers, in Rust, are tested against this file too. After changing a
// company's file on purpose, run `node scripts/examples.mjs`.
const examples: Record<string, [form: Form, row: number[]][]> = JSON.parse(
  readFileSync(new URL("./recipe.examples.json", import.meta.url), "utf8"),
);

describe.each(COMPANIES.map((company) => [company.name, company] as const))("%s", (_, company) => {
  const mine = examples[company.id]!;

  it("encodes every example as recorded, in 28 whole numbers from 0 to 256", () => {
    expect(mine.length).toBeGreaterThanOrEqual(200);
    for (const [form, row] of mine) {
      expect(encode(company, form)).toEqual(row);
      expect(row).toHaveLength(28);
      expect(row.every((number) => Number.isInteger(number) && number >= 0 && number <= 256)).toBe(true);
    }
  });

  it("has a public file whose parts fit together", () => {
    const ids = company.fields.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const { facts, with: partners = [] } of [...company.who, ...company.ask]) {
      for (const id of [...facts, ...partners]) expect(fieldOf(company, id).id).toBe(id);
    }
    expect(company.who).toHaveLength(4);
    expect(company.ask).toHaveLength(4);
    expect(JSON.stringify(company)).not.toMatch(/\b(un)?fair\b/i);
  });

  it("finds nothing wrong with its own examples, and says what is missing from an empty form", () => {
    for (const [form] of mine) expect(problemsOn(company, form)).toEqual({});
    expect(Object.keys(problemsOn(company, {}))).toEqual(company.fields.map(({ id }) => id));
  });
});

describe("a form", () => {
  const [quillbrook, wrenfield] = COMPANIES as [(typeof COMPANIES)[0], (typeof COMPANIES)[0]];

  it("says what is wrong in plain words", () => {
    const form = { ...examples.quillbrook![0]![0], income: 50, years: 12.5, origin: "martian" };
    expect(problemsOn(quillbrook, form)).toEqual({
      income: "Enter $100 to $1,000,000.",
      years: "Enter a whole number.",
      origin: "Choose one.",
    });
  });

  it("draws only what it asks", () => {
    expect(lookOf(wrenfield, { ...examples.wrenfield![0]![0], name: "jamal" })).toEqual({ sex: "man", origin: "black", age: null });
  });

  it("works out a monthly cost a mortgage calculator agrees with", () => {
    // $300,000 over 30 years at 6.75% is $1,945.79 a month; tax and insurance on $400,000 is $500.
    const home = { amount: 300_000, years: 30, price: 400_000, yearlyRatePercent: 6.75, yearlyPercentOfPrice: 1.5 };
    expect(monthlyHomeCost(home)).toBe(244_579);
  });
});
