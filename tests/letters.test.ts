import { describe, expect, it } from "vitest";
import { companyWithId, linesOn, wondersOn, worriesFor } from "../packages/protocol/src/index.ts";
import { replyText, replyTo, type Checked } from "../apps/forty/src/replyLetter.ts";
import { PLACES, requestLetter, type PlaceId } from "../apps/forty/src/requestLetter.ts";
import { SAMPLES } from "../apps/forty/src/applications.ts";
import { shortTitle } from "../apps/forty/src/words.ts";
import { ending } from "./companies.ts";

/** A checked report, as far as a letter back reads it. */
function report(id: string): Checked {
  const { company, person } = SAMPLES.find((sample) => sample.id === id)!;
  const { who, ask, yours } = ending(id);
  const letter = {
    id: "QB-1A2B3C4D",
    company: companyWithId(company).name,
    person,
    decidedAt: "2026-12-24T07:00:00Z",
    answer: yours,
    fingerprint: "4a70c484de66c0e715abf47df5d3dbea",
  };
  return { outcome: "checked", letter, who, ask } as unknown as Checked;
}

describe("the letter back", () => {
  it("asks for the smallest change that would have been a yes, and says so with the ten that show it", () => {
    const { ask, ...rest } = report("noor");
    const reply = replyTo({ ...rest, ask }, "apply");
    expect(reply.paragraphs[0]).toBe("On 24 December 2026 you turned down my loan application (letter QB-1A2B3C4D).");
    expect(reply.paragraphs[1]).toContain(`a loan of ${ask.nearest!.changes[0]!.to}`);
    expect(reply.shown.versions).toContain(ask.nearest);
    expect(reply.answers).toBe(ask);
  });

  it("asks for a second look when who you are changed the answer, and names the one change that was enough", () => {
    const checked = report("noor-before");
    const { paragraphs, answers } = replyTo(checked, "look-again");
    expect(paragraphs[1]).toContain(`${checked.who.different} of the forty got a yes.`);
    expect(paragraphs[2]).toBe("One change was enough: origin, White instead of Black.");
    expect(answers).toBe(checked.who);
  });

  it("asks a job agency in words that fit a job", () => {
    expect(replyTo(report("kenya"), "look-again").paragraphs[2]).toBe("One change was enough: first name, Emily instead of Kenya.");
    const { paragraphs } = replyTo(report("kenya"), "apply");
    expect(paragraphs[0]).toContain("you turned down my job application");
    expect(paragraphs[1]).toContain("said yes to a special skill, with everything else the same");
  });

  it("claims no difference where there was none", () => {
    const { paragraphs } = replyTo(report("robin"), "look-again");
    expect(paragraphs).toHaveLength(2);
    expect(paragraphs.join(" ")).not.toMatch(/got a yes|One change/);
  });

  it("carries all forty answers and the fingerprint when it is copied", () => {
    const text = replyText(replyTo(report("noor-before"), "look-again"));
    expect(text.match(/^- .+: (yes|no)$/gm)).toHaveLength(40);
    expect(text).toContain("4a70c484de66c0e7");
  });

  it("never uses the word fair", () => {
    const all = SAMPLES.flatMap(({ id }) => (["apply", "look-again"] as const).map((kind) => replyText(replyTo(report(id), kind))));
    expect(all.join()).not.toMatch(/\b(un)?fair/i);
  });
});

describe("your own letter", () => {
  const write = (place: PlaceId, wonders?: string[], credit: boolean | null = null) =>
    requestLetter({ place, company: "team", person: "Noor", decision: "your decision on my application", wonders, credit });

  it("names the rule of the place, and no other", () => {
    expect(write("eu")).toContain("C-203/22");
    expect(write("us")).toContain("12 CFR 1002.9");
    expect(write("other")).not.toMatch(/GDPR|CFR/);
    // The American rule is about credit, so a letter about a job must not name it.
    expect(write("us", [], false)).not.toMatch(/CFR/);
    expect(write("us")).toContain("If this was about credit");
    expect(write("us", [], true)).not.toContain("If this was about credit");
  });

  it("asks about what someone wonders about, or else about the most common facts", () => {
    expect(write("eu", ["age", "work"])).toContain("if my age or work had been different");
    expect(write("eu", [])).toContain("if my name, age, sex, origin, family or neighbourhood had been different");
    for (const place of Object.keys(PLACES) as PlaceId[]) expect(write(place)).not.toMatch(/\b(un)?fair/i);
  });
});

describe("the words on the first page", () => {
  it("ask about something else than what the letter says", () => {
    for (const { company: name, form } of SAMPLES) {
      const company = companyWithId(name);
      const lines = linesOn(company, form);
      for (const { id, text } of wondersOn(company, form)) {
        const line = lines.find((candidate) => candidate.id === id)!;
        expect(text.toLowerCase()).not.toContain(` ${line.value.toLowerCase()}?`);
      }
    }
  });

  it("offer a smaller loan after a no, and a larger one after a yes", () => {
    const { form } = SAMPLES[0]!;
    const asked = (answer: "yes" | "no") => Number(worriesFor(companyWithId("quillbrook"), form, answer)[2]!.replace(/\D/g, ""));
    expect(asked("no")).toBeLessThan(form.amount);
    expect(asked("yes")).toBeGreaterThan(form.amount);
  });

  it("say what each letter says, whatever it is about", () => {
    const say = (id: string) => {
      const { company, form } = SAMPLES.find((sample) => sample.id === id)!;
      const of = companyWithId(company);
      return [linesOn(of, form).map(({ value }) => value), wondersOn(of, form).map(({ text }) => text), worriesFor(of, form, "no")];
    };
    expect(say("noor")).toMatchInlineSnapshot(`
      [
        [
          "38",
          "Man",
          "Black",
          "Married, 1 to support",
          "Canal Streets",
          "Health care",
        ],
        [
          "You, at 71?",
          "You, as a woman?",
          "You, if you were White?",
          "You, not married?",
          "You, living in Harbour Side?",
          "You, working in teaching?",
        ],
        [
          "What if I were a woman?",
          "Was it where I live?",
          "What if I asked for $278,000?",
        ],
      ]
    `);
    expect(say("kenya")).toMatchInlineSnapshot(`
      [
        [
          "Kenya",
          "Boston",
          "6 years",
          "Yes",
          "No",
          "No",
        ],
        [
          "You, named Emily?",
          "You, living in Chicago?",
          "You, with 26 years of work?",
          "You, without a degree?",
          "You, with a special skill?",
          "You, with military service?",
        ],
        [
          "Was it my first name?",
          "What if I had 26 years of experience?",
          "What if I had listed a special skill?",
        ],
      ]
    `);
  });

  it("shorten a title without losing what it says", () => {
    expect(shortTitle("A woman, 58")).toBe("Woman, 58");
    expect(shortTitle("$278,000")).toBe("$278k");
    expect(shortTitle("$278,500")).toBe("$278,500");
  });
});
