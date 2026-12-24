import { describe, expect, it } from "vitest";
import { companyWithId } from "@forty/protocol";
import { readAnswers } from "./answers.ts";

const quillbrook = companyWithId("quillbrook");

describe("answers in an agent's words", () => {
  it("become values of the form", () => {
    const said = { amount: "$280,000", years: "20 years", married: "No", neighbourhood: "Harbour Side", fixedRate: "can change" };
    const answers = Object.entries(said).map(([question, value]) => ({ question, value }));
    expect(readAnswers(quillbrook, answers)).toEqual({
      form: { amount: 280_000, years: 20, married: false, neighbourhood: "harbour-side", fixedRate: false },
      problems: [],
    });
  });

  it("come back as a problem when they are unclear, and never as a guess", () => {
    const { form, problems } = readAnswers(quillbrook, [
      { question: "age", value: "middle-aged" },
      { question: "years", value: "90" },
      { question: "married", value: "sort of" },
      { question: "shoeSize", value: "41" },
    ]);
    expect(form).toEqual({});
    expect(problems).toHaveLength(4);
    expect(problems[1]).toContain("Enter 5 years to 30 years.");
  });
});
