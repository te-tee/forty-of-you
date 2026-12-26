import { describe, expect, it } from "vitest";
import { readPasted, readWorry } from "./index.ts";

const now = { amount: 306_000, price: 360_000 };

describe("reading a worry about a loan without an AI", () => {
  it.each([
    ["I think it was because of where I live.", ["neighbourhood"]],
    ["Would a woman have got another answer?", ["sex"]],
    ["Was it my age?", ["age"]],
    ["I'm over 50 and self-employed", ["age", "selfEmployed"]],
    ["As a single mother I never had a chance", ["sex", "married", "dependants"]],
    ["Would a white man have got the loan?", ["sex", "origin"]],
    ["Is it because I didn’t go to college?", ["college"]],
    ["because of my kids", ["dependants"]],
    ["my job", ["work"]],
    ["they turned me down for no reason", []],
    ["asdf", []],
    ["", []],
  ])("%s", (words, facts) => {
    const read = readWorry("quillbrook", words, now);
    expect(read.facts).toEqual(facts);
    expect(read.wish).toEqual({});
  });

  it.each([
    ["What if I had asked for $280,000?", { amount: 280_000 }],
    ["what if I asked for 280k", { amount: 280_000 }],
    ["What if I asked for 280.000", { amount: 280_000 }],
    ["$20,000 less", { amount: 286_000 }],
    ["10% less", { amount: 275_000 }],
    ["what if I had borrowed less?", { amount: 275_000 }],
    ["What if the house cost $320,000?", { price: 320_000, amount: 266_000 }],
    ["paying it back over 20 years", { years: 20 }],
    ["What if my brother co-signed?", { cosigner: true }],
    ["What if I had asked for $282,000 and someone signed too?", { amount: 282_000, cosigner: true }],
    ["a variable rate without insurance", { fixedRate: false, insured: false }],
    ["I earn $5,200 a month, is that why?", {}],
    ["I am 38 years old", {}],
  ])("%s", (words, wish) => {
    expect(readWorry("quillbrook", words, now).wish).toEqual(wish);
  });

  it("says what this lender never asked", () => {
    expect(readWorry("quillbrook", "My surname sounds foreign", now)).toMatchObject({ facts: ["origin"], notOnTheForm: ["a name"] });
    expect(readWorry("quillbrook", "I use a wheelchair", now)).toMatchObject({ facts: [], notOnTheForm: ["a health condition"] });
    expect(readWorry("quillbrook", "There is a career break on my CV", now).notOnTheForm).toEqual(["a career break"]);
  });
});

describe("reading a worry about a job without an AI", () => {
  it.each([
    ["I think it was my name.", ["name"], {}, []],
    ["Is it because I'm Black?", ["name"], {}, ["origin"]],
    ["Would a man have been called?", ["name"], {}, ["sex"]],
    ["Was it the gap between my jobs?", [], { gap: false }, []],
    ["What if I had 10 years of experience?", [], { experience: 10 }, []],
    ["What if I listed a special skill and volunteer work?", [], { special: true, volunteer: true }, []],
    ["what if I left out my degree", [], { college: false }, []],
    ["what if I had computer skills", [], { computer: true }, []],
    ["What if I applied as a manager?", [], { job: "manager" }, []],
    ["I am too old for them", [], {}, ["age"]],
    ["asdf", [], {}, []],
  ])("%s", (words, facts, wish, notOnTheForm) => {
    expect(readWorry("wrenfield", words, {})).toMatchObject({ facts, wish, notOnTheForm });
  });
});

// Things people are likely to type, in the way they type on a phone.
describe("reading words typed in a hurry", () => {
  const loan = { ...now, years: 30, fixedRate: true };
  it.each([
    ["im 38", ["age"], {}, []],
    ["where im from", ["origin"], {}, []],
    ["im a nurse", ["work"], {}, []],
    ["didnt go to uni", ["college"], {}, []],
    ["asked for too much", [], { amount: 275_000 }, []],
    ["the house is too expensive", [], { price: 324_000, amount: 270_000 }, []],
    ["bigger down payment", [], { amount: 275_000 }, []],
    ["shorter loan", [], { years: 15 }, []],
    ["interest rate", [], { fixedRate: false }, []],
    ["my income", [], {}, ["income"]],
    ["i dont earn enough", [], {}, ["income"]],
    ["bad credit", [], {}, ["payment history"]],
    ["too much debt", [], {}, ["debts"]],
    ["i was late on a few bills", [], {}, ["payment history"]],
  ])("a loan: %s", (words, facts, wish, leftAsItIs) => {
    expect(readWorry("quillbrook", words, loan)).toMatchObject({ facts, wish, notOnTheForm: [], leftAsItIs });
  });

  it.each([
    ["what if i was called emily", ["name"], {}, []],
    ["not enough experience", [], { experience: 12 }, []],
    ["my degree", [], { college: false }, []],
    ["no awards", [], { honors: true }, []],
    ["typos", [], {}, ["spelling"]],
    ["my photo", [], {}, ["a photo"]],
  ])("a job: %s", (words, facts, wish, notOnTheForm) => {
    const job = { experience: 6, college: true, honors: false };
    expect(readWorry("wrenfield", words, job)).toMatchObject({ facts, wish, notOnTheForm, leftAsItIs: [] });
  });
});

describe("the words behind what plain rules found", () => {
  it.each([
    ["quillbrook", "I'm over 50, and what if I had asked for $20,000 less over 20 years?"],
    ["quillbrook", "My brother would have co-signed. A bigger deposit, or without insurance?"],
    ["quillbrook", "The house was too expensive and my surname sounds foreign"],
    ["wrenfield", "I had a career break. What if I applied as a manager with 10 years of experience?"],
    ["wrenfield", "I left out my degree, and I am too old for them"],
  ])("%s: “%s” gives a quote for everything", (company, words) => {
    const { facts, wish, notOnTheForm, leftAsItIs, because } = readWorry(company, words, { ...now, years: 30, fixedRate: true, experience: 6 });
    const found = [...facts, ...Object.keys(wish), ...notOnTheForm, ...leftAsItIs];
    expect(found.length).toBeGreaterThan(1);
    for (const one of found) {
      expect(because[one], one).toBeTruthy();
      expect(words.toLowerCase()).toContain(because[one]);
    }
  });

  it.each([
    ["I have 2 kids, and I would have asked for 20k less", { amount: 286_000 }, "20k less"],
    ["I am 1 of 3 sisters, what if I had asked for $20,000 less?", { amount: 286_000 }, "$20,000 less"],
    ["It took them 5 days to say no. What if I had asked for $280,000?", { amount: 280_000 }, "$280,000"],
    ["I called them 2 times, was it too much money?", { amount: 275_000 }, "too much"],
    [`${"so I waited and called again ".repeat(8)}and maybe a bigger deposit`, { amount: 275_000 }, "a bigger deposit"],
  ])("money: “%s” quotes the few words that say it", (words, wish, quote) => {
    const read = readWorry("quillbrook", words, { ...now, years: 30, fixedRate: true });
    expect(read.wish).toEqual(wish);
    expect(read.because.amount).toBe(quote);
  });

  it("does not take the law at the end of a letter for something about the person", () => {
    const law = "The Equal Credit Opportunity Act prohibits creditors from discriminating against applicants\non the basis of race, color,\nreligion, sex, marital status or age.";
    expect(readPasted(`Your loan was declined. ${law}\nOak Bank`).facts).toEqual([]);
    expect(readPasted(`Your loan was declined. ${law}\nOak Bank\n\nI am 61.`).because).toEqual({ age: "i am 61" });
    expect(readPasted("They said no on the basis of my age.").facts).toEqual(["age"]);
  });

  it("finds what a pasted letter was about, and who they are", () => {
    const { about, facts, because } = readPasted("Dear Ms Roe, we cannot offer you the flat. I am 61 and I use a wheelchair.");
    expect(about).toBe("home");
    expect(facts).toEqual(["age", "health"]);
    expect(because.health).toBe("wheelchair");
  });
});
