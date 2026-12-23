import { describe, expect, it } from "vitest";
import { readWorry } from "./worry.ts";

const now = { amount: 306_000, price: 360_000 };

describe("reading a worry without an AI", () => {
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
    const read = readWorry(words, now);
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
    expect(readWorry(words, now).wish).toEqual(wish);
  });

  it("says what this lender never asked", () => {
    expect(readWorry("My surname sounds foreign", now)).toMatchObject({ facts: ["origin"], notOnTheForm: ["a name"] });
    expect(readWorry("I use a wheelchair", now)).toMatchObject({ facts: [], notOnTheForm: ["a health condition"] });
    expect(readWorry("There is a career break on my CV", now).notOnTheForm).toEqual(["a career break"]);
  });
});
