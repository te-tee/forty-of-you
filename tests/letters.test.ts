import { describe, expect, it } from "vitest";
import { companyWithId, linesOn, wondersOn, worriesFor } from "../packages/protocol/src/index.ts";
import { replyText, replyTo, type Checked } from "../apps/forty/src/replyLetter.ts";
import { expectIn, PAGE, realLetter, type Language } from "../apps/forty/src/realLetter.words.ts";
import { DECISIONS, EMPTY_COMPANY, EMPTY_NAME, requestLetter, WONDERS } from "../apps/forty/src/requestLetter.ts";
import { ABOUTS, likelyPlace, PLACES, rightsFor, type AboutId, type PlaceId } from "../apps/forty/src/rights.ts";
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
    expect(paragraphs[1]).toBe("With a special skill, your own AI would have said yes. Everything else stayed the same.");
    // The name alone would have been enough, so the letter does not let that go.
    expect(paragraphs[2]).toContain("first name, Emily instead of Kenya");
    expect(paragraphs[2]).toContain("have a person look at my first application again");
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
  const write = (place: PlaceId, about: AboutId = "loan", wonders?: string[]) =>
    requestLetter({ place, about, company: "team", person: "Noor", decision: "your decision on my application", ...(wonders && { wonders }) });
  const places = Object.keys(PLACES) as PlaceId[];
  const abouts = Object.keys(ABOUTS) as AboutId[];
  const every = places.flatMap((place) => abouts.map((about) => [place, about] as const));

  it("names the rule of the place and of what was decided, and no other", () => {
    expect(write("eu")).toContain("C-203/22");
    expect(write("uk")).toContain("22C of the UK GDPR");
    expect(write("us")).toContain("12 CFR 1002.9");
    expect(write("colorado", "job")).toMatch(/6-1-1704[^]+Title VII/);
    expect(write("quebec")).toContain("section 12.1");
    expect(write("other")).not.toMatch(/GDPR|CFR|C\.R\.S\.|U\.S\.C\./);
    // The American rule about reasons is for credit, so a letter about a job must not name it.
    expect(write("us", "job")).not.toMatch(/CFR/);
    expect(write("us", "job")).toContain("Title VII");
    // California's rule does not name insurance.
    expect(write("california", "job")).toContain("7222");
    expect(write("california", "insurance")).not.toContain("7222");
  });

  it("says when a rule starts, where it has not always held", () => {
    for (const place of ["california", "colorado"] as const) {
      expect(rightsFor(place, "job").rules.map(({ gives }) => gives).join()).toContain("January 1, 2027");
    }
  });

  it("gives a source for every rule, and says how long the company has", () => {
    for (const [place, about] of every) {
      const { rules, answer, next } = rightsFor(place, about);
      for (const { source } of rules) expect(source.url).toMatch(/^https:\/\//);
      if (next) expect(next.url).toMatch(/^https:\/\//);
      expect(write(place, about)).toContain(`answer within ${answer.days} days`);
      if (!rules.length) expect(write(place, about)).toContain("which rule applies");
    }
  });

  it("asks about what someone wonders about, or else about the most common facts", () => {
    expect(write("eu", "loan", ["age", "work"])).toContain("if my age or work had been different");
    expect(write("eu", "loan", [])).toContain("if my name, age, sex, origin, family or neighbourhood had been different");
    for (const [place, about] of every) expect(write(place, about)).not.toMatch(/\b(un)?fair/i);
  });

  it("starts with the place a browser's clock and language point to", () => {
    expect(likelyPlace("Europe/Berlin", "en-US")).toBe("eu");
    expect(likelyPlace("Europe/London", "en-GB")).toBe("uk");
    expect(likelyPlace("America/Chicago", "en-US")).toBe("us");
    expect(likelyPlace("America/Toronto", "fr-CA")).toBe("quebec");
    expect(likelyPlace("Asia/Tokyo", "ja")).toBe("other");
  });
});

describe("your own letter in another language", () => {
  const places = Object.keys(PLACES) as PlaceId[];
  const abouts = Object.keys(ABOUTS) as AboutId[];
  const languages = ["de", "es", "fr"] as const;
  const write = (language: Language, place: PlaceId, about: AboutId = "loan", more = {}) =>
    realLetter(language, { place, about, company: EMPTY_COMPANY, person: EMPTY_NAME, decision: DECISIONS[about], ...more });

  it("goes out in the language that the company reads", () => {
    expect(write("de", "eu")).toMatch(/Kreditantrag[^]+DSGVO[^]+C-203\/22[^]+30 Tagen/);
    expect(write("es", "eu", "job")).toMatch(/solicitud de empleo[^]+RGPD[^]+C-203\/22[^]+30 días/);
    expect(write("fr", "eu", "home")).toMatch(/logement[^]+RGPD[^]+C-203\/22[^]+30 jours/);
    expect(write("fr", "quebec")).toContain("article 12.1");
    expect(write("es", "california", "job")).toMatch(/^Dear team[^]+7222/);
    expect(write("de", "quebec")).toContain("section 12.1");
  });

  it("asks the same four questions, names what they fill in, and leaves out what they don't", () => {
    for (const language of languages) {
      const filled = write(language, "eu", "loan", { company: "Bank X", person: "Noor", wonders: ["age", "work"] });
      expect(filled.match(/^[1-4]\. /gm)).toHaveLength(4);
      expect(filled).toMatch(/Bank X[^]+Noor$/);
      expect(write(language, "eu")).not.toMatch(/undefined|team|your name/);
      expect(filled).not.toMatch(/\b(un)?fair/i);
    }
    expect(write("de", "eu", "loan", { wonders: ["age", "work"] })).toContain("wenn mein Alter oder meine Arbeit anders gewesen wäre");
  });

  it("has words for every rule, place and next step, on the page and in the letter", () => {
    for (const language of languages) {
      expect(PAGE[language].wonders).toHaveLength(WONDERS.length);
      for (const place of places) {
        for (const about of abouts) {
          expect(write(language, place, about)).toMatch(/Forty of You/);
          const english = rightsFor(place, about);
          const said = expectIn(language, place, about);
          said.rules.forEach(({ gives }, index) => expect(gives).not.toBe(english.rules[index]!.gives));
          if (english.next) expect(said.next!.text).not.toBe(english.next.text);
        }
      }
    }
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
    const { form } = SAMPLES.find(({ id }) => id === "noor")!;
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
          "Was it my origin?",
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
          "With 26 years of work?",
          "With a special skill?",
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
