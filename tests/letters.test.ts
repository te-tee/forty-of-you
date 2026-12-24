import { describe, expect, it } from "vitest";
import { factsOf } from "../packages/protocol/src/index.ts";
import { replyText, replyTo, type Checked } from "../apps/forty/src/replyLetter.ts";
import { PLACES, requestLetter, type PlaceId } from "../apps/forty/src/requestLetter.ts";
import { SAMPLES } from "../apps/forty/src/samples.ts";
import { linesOf, questionsAbout, readyWorries, shortTitle } from "../apps/forty/src/words.ts";
import { ending } from "./lender.ts";

/** A checked report, as far as a letter back reads it. */
function report(id: string): Checked {
  const { form } = SAMPLES.find((sample) => sample.id === id)!;
  const { who, ask, yours } = ending(id);
  const letter = {
    id: "QB-1A2B3C4D",
    company: "Quillbrook Home Loans",
    person: "Noor Lindqvist",
    decidedAt: "2026-12-24T07:00:00Z",
    answer: yours,
    facts: factsOf(form),
    fingerprint: "4a70c484de66c0e715abf47df5d3dbea",
  };
  return { outcome: "checked", letter, who, ask } as unknown as Checked;
}

describe("the letter back", () => {
  it("asks for the smallest change that would have been a yes, and says so with the ten that show it", () => {
    const { ask, ...rest } = report("noor");
    const reply = replyTo({ ...rest, ask }, "apply");
    expect(reply.paragraphs[0]).toBe("On 24 December 2026 you turned down my application for $306,000 (letter QB-1A2B3C4D).");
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
  const write = (place: PlaceId, wonders?: string[]) =>
    requestLetter({ place, company: "team", person: "Noor", decision: "your decision on my application", wonders });

  it("names the rule of the place, and no other", () => {
    expect(write("eu")).toContain("C-203/22");
    expect(write("us")).toContain("12 CFR 1002.9");
    expect(write("other")).not.toMatch(/GDPR|CFR/);
  });

  it("asks about what someone wonders about, or else about the most common facts", () => {
    expect(write("eu", ["age", "work"])).toContain("if my age or work had been different");
    expect(write("eu", [])).toContain("if my age, sex, origin, family or neighbourhood had been different");
    for (const place of Object.keys(PLACES) as PlaceId[]) expect(write(place)).not.toMatch(/\b(un)?fair/i);
  });
});

describe("the words on the first page", () => {
  it("ask about something else than what the letter says", () => {
    for (const { form } of SAMPLES) {
      const lines = linesOf(form);
      for (const { id, text } of questionsAbout(form)) {
        const line = lines.find((candidate) => candidate.id === id)!;
        expect(text.toLowerCase()).not.toContain(` ${line.value.toLowerCase()}?`);
      }
    }
  });

  it("offer a smaller loan after a no, and a larger one after a yes", () => {
    const { form } = SAMPLES[0]!;
    const asked = (answer: "yes" | "no") => Number(readyWorries(form, answer)[2]!.replace(/\D/g, ""));
    expect(asked("no")).toBeLessThan(form.amount);
    expect(asked("yes")).toBeGreaterThan(form.amount);
  });

  it("shorten a title without losing what it says", () => {
    expect(shortTitle("A woman, 58")).toBe("Woman, 58");
    expect(shortTitle("$278,000")).toBe("$278k");
    expect(shortTitle("$278,500")).toBe("$278,500");
  });
});
