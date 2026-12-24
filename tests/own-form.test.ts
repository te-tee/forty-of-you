import { describe, expect, it, vi } from "vitest";
import origins from "../origins.json" with { type: "json" };
import { COMPANIES, inWords, problemsOn } from "../packages/protocol/src/index.ts";

vi.stubGlobal("__SITE__", "forty");
vi.stubGlobal("__ORIGINS__", origins.local);
const { answered, caseOf, formIn, newCase, sorted } = await import("../apps/forty/src/ownCase.ts");

describe("the form of a visitor's own case", () => {
  it("starts filled in, so that every company's form could be sent as it is", () => {
    for (const company of COMPANIES) expect(problemsOn(company, formIn(newCase(company.id)))).toEqual({});
  });

  it("shows a few questions first, and leaves none out", () => {
    for (const company of COMPANIES) {
      const { first, later } = sorted(company);
      expect(first.length).toBeLessThanOrEqual(8);
      expect([...first, ...later].map(({ id }) => id).sort()).toEqual(company.fields.map(({ id }) => id).sort());
    }
  });

  it("keeps the answers on one company's form while another one is open", () => {
    const loan = answered(newCase("quillbrook"), "amount", 90_000);
    const job = answered({ ...loan, company: "wrenfield" }, "experience", 12);
    expect(formIn(job).experience).toBe(12);
    expect(formIn({ ...job, company: "quillbrook" }).amount).toBe(90_000);
    expect(formIn(newCase("quillbrook")).amount).not.toBe(90_000);
  });

  it("opens again with what was sent, also when the guide filled it in", () => {
    const form = { ...formIn(newCase("wrenfield")), experience: 3 };
    const again = caseOf({ id: "own", company: "wrenfield", person: "Ada Example", form }, newCase("quillbrook"));
    expect(again).toMatchObject({ company: "wrenfield", person: "Ada Example" });
    expect(formIn(again)).toEqual(form);
  });

  it("never has two answers to a question that read the same, because a list is picked from by its words", () => {
    for (const { fields } of COMPANIES) {
      for (const field of fields) {
        const values = field.kind === "choice" ? field.options.map(({ id }) => id) : field.kind === "number" && field.names ? Object.keys(field.names).map(Number) : [];
        expect(new Set(values.map((value) => inWords(field, value))).size, field.id).toBe(values.length);
      }
    }
  });
});
