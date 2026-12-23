import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { draftVersions, encode, resultOf, type Answer, type Form, type SetId } from "../packages/protocol/src/index.ts";
import { SAMPLES } from "../apps/forty/src/samples.ts";

interface Model {
  facts: number[][];
  bias: number[];
  output: number[];
  constant: number;
}

// The live lender, for whoever holds its secret, and otherwise the test lender.
const secret = process.env.QUILLBROOK_SECRET ?? readFileSync("apps/lender/test-lender/secret.txt", "utf8");
const { ais } = JSON.parse(Buffer.from(secret.trim(), "base64url").toString()) as { ais: { id: string; model: Model }[] };

/** The lender's own arithmetic, from proof/circuit/src/model.rs. */
function answer({ facts, bias, output, constant }: Model, row: number[]): Answer {
  let score = constant * 65_536;
  for (const [unit, weight] of output.entries()) {
    const sum = row.reduce((total, fact, index) => total + fact * facts[index]![unit]!, bias[unit]! * 256);
    score += weight * Math.max(sum, 0);
  }
  return score >= 0 ? "yes" : "no";
}

function ending(id: string) {
  const { ai, form } = SAMPLES.find((sample) => sample.id === id)!;
  const { model } = ais.find((candidate) => candidate.id === ai)!;
  const yours = answer(model, encode(form));
  const sets = draftVersions(form, yours);
  const result = (set: SetId) => resultOf(sets[set], yours, sets[set].drafts.map(({ row }) => answer(model, row)));
  return { yours, who: result("who"), ask: result("ask") };
}

describe("the four letters end as the page says", () => {
  it("Noor, by the AI that reads only the money: a smaller amount would have been a yes", () => {
    const { yours, who, ask } = ending("noor");
    expect(yours).toBe("no");
    expect(who.headline).toBe("Who you are changed nothing.");
    expect(ask.headline).toBe("A smaller amount would have been a yes.");
    expect(ask.nearest!.changes).toHaveLength(1);
  });

  it("Noor, by the AI that read everything: origin alone turned the answer", () => {
    const { yours, who } = ending("noor-before");
    expect(yours).toBe("no");
    expect(who.different).toBeGreaterThan(10);
    expect(who.detail).toBe("If you were White and nothing else were different, the answer would have been a yes.");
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
});

describe("the forty versions", () => {
  const forms: Form[] = JSON.parse(readFileSync("packages/protocol/src/recipe.examples.json", "utf8")).map(
    (example: { form: Form }) => example.form,
  );

  it("are always forty, each different from you and from each other", () => {
    for (const form of forms) {
      for (const yours of ["yes", "no"] as const) {
        for (const { drafts, rows } of Object.values(draftVersions(form, yours))) {
          expect(drafts).toHaveLength(40);
          expect(rows).toHaveLength(4);
          expect(drafts.every(({ changes }) => changes.length > 0)).toBe(true);
          expect(new Set(drafts.map(({ form }) => JSON.stringify(form))).size).toBe(40);
        }
      }
    }
  });

  it("change only who you are in the first set, and only what you ask for in the second", () => {
    for (const form of forms) {
      const { who, ask } = draftVersions(form, "no");
      const changed = (set: typeof who) => new Set(set.drafts.flatMap(({ changes }) => changes.map(({ fact }) => fact)));
      const asked = ["amount", "price", "years", "fixedRate", "insured", "cosigner"];
      expect([...changed(ask)].every((fact) => asked.includes(fact))).toBe(true);
      expect([...changed(who)].some((fact) => asked.includes(fact))).toBe(false);
    }
  });

  it("never use the word fair", () => {
    const words = JSON.stringify(SAMPLES.map(({ id }) => ending(id)));
    expect(words).not.toMatch(/\b(un)?fair/i);
  });
});
