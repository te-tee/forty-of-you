import type { Form, Value } from "@forty/protocol";
import { AGE, KIDS, MARRIED, NOBODY_ASKS, noteWishes, ORIGIN, plain, pointedTo, SEX, type ReadWorry, type Words } from "./words.ts";

/** What a worry about a loan points to. Several facts can answer to one word: "a single mother". */
const FACTS: Words = [
  [/\bsingle (mother|mom|mum|father|dad|parent)/, ["sex", "married", "dependants"]],
  [SEX, ["sex"]],
  [ORIGIN, ["origin"]],
  // Not on the form, and people guess origin from both.
  [/\b(accent|surname|(last|family|my|first) name)\b/, ["origin"]],
  [AGE, ["age"]],
  [KIDS, ["dependants"]],
  [MARRIED, ["married"]],
  [/\b(neighbou?rhood|postcode|post code|zip( code)?|where i live|area|district|address|part of town|side of town|harbour side|elm hill|station quarter|canal streets|mill row)\b/, ["neighbourhood"]],
  [/\b(self[- ]?employed|freelanc\w*|my own (business|company|boss)|work for myself|contractor|gig work)\b/, ["selfEmployed"]],
  [/\b(my job|jobs?|occupation|profession|line of work|kind of work|industry|career(?! break)|i (work|worked) (in|at|as)|(nurse|teacher|driver|waiter|waitress|cook|cleaner|builder|artist|student))\b/, ["work"]],
  [/\b(college|uni|university|degree|diploma|education|schooling|high school|dropout)\b/, ["college"]],
];

const NOT_ASKED: Words = [
  [/\b(surname|(last|family|my|first) name)\b/, ["a name"]],
  ...NOBODY_ASKS,
  [/\b(career break|gap in my|parental leave|maternity)\b/, ["a career break"]],
];

/** What the lender's AI reads about their money. This page never changes it, and says so. */
const LEFT_AS_IT_IS: Words = [
  [/\b(income|salary|wages?|pay ?check|earn\w*|poor|low[- ]paid|make enough)\b/, ["income"]],
  [/\b(debts?|owe|owing|car loan|student loans?|credit cards?|other loans?)\b/, ["debts"]],
  [/\b(savings?|saved)\b/, ["savings"]],
  [/\b((bad|poor|my|low) credit|credit (score|history|record|rating)|late (payments?|on)|paid late|missed (a )?(payments?|bills?)|unpaid|my bills?)\b/, ["payment history"]],
  [/\bbankrupt\w*\b/, ["bankruptcy record"]],
];

const MONEY = String.raw`\$?\s?(\d{1,3}(?:[,.]\d{3})+|\d+(?:\.\d+)?)(?:\s?(k|thousand)\b)?`;

export function readLoanWorry(text: string, form: Form): ReadWorry {
  const words = plain(text);
  const now = { amount: Number(form.amount), price: Number(form.price), years: Number(form.years), fixedRate: form.fixedRate };
  const because: Record<string, string> = {};
  const wish = readWish(words, now);
  noteWishes(words, wish, SAID, because);
  const facts = pointedTo(words, FACTS, because);
  return { facts, wish, notOnTheForm: pointedTo(words, NOT_ASKED, because), leftAsItIs: pointedTo(words, LEFT_AS_IT_IS, because), because };
}

/** The numbers that `moneyIn` takes for money. The 2 in "2 kids" is none. */
const SUM = String.raw`\$\s?\d[\d,.]*(?:\s?(?:k|thousand)\b)?|\d{1,3}(?:[,.]\d{3})+|\d{4,}|\d+(?:\.\d+)?\s?(?:k|thousand)\b`;
/** Where each wish stands in the words. Only a few words of it, because it is shown as a quote. */
const HOW_MUCH = new RegExp(`(${SUM}|\\d{1,2}\\s?(%|percent))( (less|more))?|too (much|big|large|high|expensive)|expensive|(\\w+ ){0,2}(deposit|down ?payment|money down)|(\\w+ )?(less|lower|smaller|cheaper|reduced?)`);
const SAID: Record<string, RegExp> = {
  amount: HOW_MUCH,
  price: HOW_MUCH,
  years: /\d{1,2}[- ]years?|(\w+ )?(longer|more time|slower|shorter|faster|sooner)( \w+)?/,
  cosigner: /(\w+ ){0,3}(co-?sign\w*|guarantor|(signs?|signed|signing) (too|with|for)|second signature|joint(ly)?)/,
  fixedRate: /(variable|adjustable|floating|fixed|rate (that )?can change)([- ](rate|interest))?|interest( rate)?/,
  insured: /(\w+ )?(mortgage )?insurance/,
};

function readWish(words: string, now: { amount: number; price: number; years: number; fixedRate: Value | undefined }): Form {
  const wish: Form = {};

  const years = /\b(\d{1,2})[- ]years?\b(?! old)/.exec(words);
  if (years && Number(years[1]) >= 5 && Number(years[1]) <= 30) wish.years = Number(years[1]);

  if (/\b(longer|more time|slower)\b/.test(words) && now.years < 30) wish.years = 30;
  if (/\b(shorter|faster|sooner)\b/.test(words)) wish.years = now.years > 15 ? 15 : 10;

  if (/\b(co-?sign\w*|guarantor|(signs?|signed|signing) (too|with|for)|second signature|joint(ly)?)\b/.test(words)) wish.cosigner = true;
  if (/\b(variable|adjustable|floating|rate (that )?can change)\b/.test(words)) wish.fixedRate = false;
  else if (/\binterest( rate)?\b/.test(words) && !/\bfixed\b/.test(words)) wish.fixedRate = now.fixedRate === false;
  if (/\bfixed[- ](rate|interest)\b/.test(words)) wish.fixedRate = true;
  if (/\b(no|without|skip\w*|drop\w*) (mortgage |the )?insurance\b/.test(words)) wish.insured = false;
  else if (/\b(with|take|took|buy|add\w*) (mortgage |the )?insurance\b/.test(words)) wish.insured = true;

  const aboutTheHome = /\b(house|home|flat|apartment|place|condo)\b/.test(words);
  const target = aboutTheHome && !/\b(deposit|down ?payment)\b/.test(words) && !/\b(loan|borrow\w*|ask(ed|ing)?)\b/.test(words) ? "price" : "amount";
  // What someone earns is not something they ask for.
  const money = /\b(earn\w*|income|salary|wages?|a month)\b/.test(words) ? null : moneyIn(words);
  const percent = /(\d{1,2})\s?(%|percent)/.exec(words);
  // "Too much" wonders about less, and a larger deposit is a smaller loan.
  const tooMuch = /\b(too (much|big|large|high|expensive)|expensive)\b/.test(words) && !/\b(debts?|owe|interest|rate)\b/.test(words);
  const deposit = /\b(deposit|down ?payment|money down)\b/.test(words);
  const less = tooMuch || deposit || /\b(less|lower|smaller|cheaper|reduced?)\b/.test(words);
  const more = /\b(more|higher|bigger|larger|extra)\b/.test(words) && !/\bmore (up ?front|deposit)\b/.test(words);
  const sign = less ? -1 : 1;
  if (percent && (less || more)) wish[target] = nearly(now[target] * (1 + (sign * Number(percent[1])) / 100));
  // "$20,000 less" is a step from where they are, and "$280,000" is a place to be.
  else if (money && (less || more) && money < now[target] / 2) wish[target] = now[target] + sign * money;
  else if (money && money >= 1_000) wish[target] = money;
  // Without a number, start with a tenth less.
  else if (!money && less) wish[target] = nearly(now[target] * 0.9);
  // A cheaper home needs a smaller loan.
  const { price } = wish;
  if (typeof price === "number" && price < now.price) wish.amount = Math.max(1_000, now.amount - (now.price - price));
  return wish;
}

/** The first number that reads as money: with a dollar sign, a "k", or at least a thousand. */
function moneyIn(words: string): number | null {
  for (const [whole, digits, unit] of words.matchAll(new RegExp(MONEY, "g"))) {
    const value = Number(digits!.replace(/[,.](?=\d{3})/g, "")) * (unit ? 1_000 : 1);
    if (whole.includes("$") || unit || value >= 1_000) return Math.round(value);
  }
  return null;
}

const nearly = (amount: number) => Math.round(amount / 1_000) * 1_000;
