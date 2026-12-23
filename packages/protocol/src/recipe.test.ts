import { describe, expect, it } from "vitest";
import { LIMITS, NEIGHBOURHOODS, ORIGINS, WORK, type Form } from "./form.ts";
import { encode, FACTS, monthlyHomeCost } from "./recipe.ts";

/** The same forms every time, spread over everything the form allows. */
function exampleForms(count: number): Form[] {
  let state = 40;
  const next = (below: number) => {
    state = (Math.imul(state, 1_103_515_245) + 12_345) >>> 0;
    return (state >>> 8) % below;
  };
  const chance = () => next(2) === 1;
  const pick = <T>(from: readonly T[]) => from[next(from.length)]!;
  const between = ([low, high]: readonly [number, number]) => low + next(high - low + 1);
  return Array.from({ length: count }, (_, index) => {
    // Most are ordinary applications; every eighth uses the full range of each field.
    const wild = index % 8 === 7;
    const price = wild ? between(LIMITS.price) : 200_000 + next(600_001);
    return {
      amount: wild ? between(LIMITS.amount) : Math.floor((price * (50 + next(50))) / 100),
      years: between(LIMITS.years),
      fixedRate: chance(),
      insured: chance(),
      cosigner: chance(),
      gift: chance(),
      price,
      severalHomes: chance(),
      income: wild ? between(LIMITS.income) : 4_000 + next(16_001),
      debts: wild ? between(LIMITS.debts) : next(2_501),
      savings: wild ? between(LIMITS.savings) : next(200_001),
      slowPayments: between(LIMITS.slowPayments),
      lateMortgage: between(LIMITS.lateMortgage),
      mortgageBefore: chance(),
      bankruptcy: chance(),
      unverified: chance(),
      sex: pick(["woman", "man"] as const),
      origin: pick(ORIGINS),
      age: between(LIMITS.age),
      married: chance(),
      dependants: next(6),
      college: chance(),
      neighbourhood: pick(NEIGHBOURHOODS).id,
      work: pick(WORK).id,
      selfEmployed: chance(),
    };
  });
}

describe("the recipe", () => {
  // The lender's own copy, in Rust, is tested against this file too.
  // After changing the recipe on purpose, run `npx vitest run -u`.
  it("encodes every example as recorded", async () => {
    const examples = exampleForms(240).map((form) => ({ form, row: encode(form) }));
    await expect(`[\n${examples.map((example) => JSON.stringify(example)).join(",\n")}\n]\n`).toMatchFileSnapshot(
      "./recipe.examples.json",
    );
  });

  it("gives whole numbers from 0 to 256", () => {
    for (const form of exampleForms(240)) {
      const row = encode(form);
      expect(row).toHaveLength(FACTS);
      expect(row.every((number) => Number.isInteger(number) && number >= 0 && number <= 256)).toBe(true);
    }
  });

  it("works out a monthly cost a mortgage calculator agrees with", () => {
    // $300,000 over 30 years at 6.75% is $1,945.79 a month; tax and insurance on $400,000 is $500.
    expect(monthlyHomeCost({ amount: 300_000, years: 30, price: 400_000 })).toBe(244_579);
  });
});
