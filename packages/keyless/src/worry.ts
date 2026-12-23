import type { WhoFact, Wish } from "@forty/protocol";

export interface ReadWorry {
  facts: WhoFact[];
  wish: Wish;
  /** Things they named that are not on the form, though something close to them may be. */
  notOnTheForm: string[];
}

/** What the words of a worry point to. Several facts can answer to one word: "a single mother". */
const WORDS: [RegExp, WhoFact[]][] = [
  [/\bsingle (mother|mom|mum|father|dad|parent)/, ["sex", "married", "dependants"]],
  [/\b(woman|women|female|girl|man|men|male|gender|sex|sexis[mt]|mother|father|lady)\b/, ["sex"]],
  [/\b(black|white|hispanic|latin[aox]?|race|racis[mt]|racial|ethnic\w*|origins?|skin|immigrants?|foreign\w*|nationality|accent|surname|(last|family|my|first) name)\b/, ["origin"]],
  [/\b(age|ageis[mt]|old|older|young|younger|too old|elderly|retire\w*|pension\w*|(over|under|past) (30|35|40|45|50|55|60|65|70)|[2-7]\d years old)\b/, ["age"]],
  [/\b(kids?|child(ren)?|bab(y|ies)|pregnan\w*|dependants?|dependents?|(big|large) family)\b/, ["dependants"]],
  [/\b(un)?married\b|\b(marriage|divorced?|widow(ed|er)?|wife|husband|not married|i'?m single|i am single|being single)\b/, ["married"]],
  [/\b(neighbou?rhood|postcode|post code|zip( code)?|where i live|area|district|address|part of town|side of town|harbour side|elm hill|station quarter|canal streets|mill row)\b/, ["neighbourhood"]],
  [/\b(self[- ]?employed|freelanc\w*|my own (business|company|boss)|work for myself|contractor|gig work)\b/, ["selfEmployed"]],
  [/\b(my job|jobs?|occupation|profession|line of work|kind of work|industry|career(?! break))\b/, ["work"]],
  [/\b(college|university|degree|diploma|education|schooling|high school|dropout)\b/, ["college"]],
];

const NOT_ON_THE_FORM: [RegExp, string][] = [
  [/\b(surname|(last|family|my|first) name)\b/, "a name"],
  [/\baccent\b/, "an accent"],
  [/\b(disab\w*|wheelchair|illness|health|sick)\b/, "a health condition"],
  [/\b(career break|gap in my|parental leave|maternity)\b/, "a career break"],
  [/\b(gay|lesbian|trans|transgender|queer|lgbt\w*)\b/, "who someone loves or their gender identity"],
  [/\b(religio\w*|muslim|jewish|christian|hindu|church|mosque)\b/, "religion"],
];

const MONEY = String.raw`\$?\s?(\d{1,3}(?:[,.]\d{3})+|\d+(?:\.\d+)?)\s?(k|thousand)?`;

/** Finds the facts and wishes in someone's own words. `now` is what is on their letter. */
export function readWorry(text: string, now: { amount: number; price: number }): ReadWorry {
  const words = text.toLowerCase().replaceAll("’", "'");
  const facts = WORDS.flatMap(([pattern, ids]) => (pattern.test(words) ? ids : []));
  return {
    facts: [...new Set(facts)],
    wish: readWish(words, now),
    notOnTheForm: NOT_ON_THE_FORM.flatMap(([pattern, name]) => (pattern.test(words) ? [name] : [])),
  };
}

function readWish(words: string, now: { amount: number; price: number }): Wish {
  const wish: Wish = {};

  const years = /\b(\d{1,2})[- ]years?\b(?! old)/.exec(words);
  if (years && Number(years[1]) >= 5 && Number(years[1]) <= 30) wish.years = Number(years[1]);

  if (/\b(co-?sign\w*|guarantor|(signs?|signed|signing) (too|with|for)|second signature|joint(ly)?)\b/.test(words)) wish.cosigner = true;
  if (/\b(variable|adjustable|floating|rate (that )?can change)\b/.test(words)) wish.fixedRate = false;
  if (/\bfixed[- ](rate|interest)\b/.test(words)) wish.fixedRate = true;
  if (/\b(no|without|skip\w*|drop\w*) (mortgage |the )?insurance\b/.test(words)) wish.insured = false;
  else if (/\b(with|take|took|buy|add\w*) (mortgage |the )?insurance\b/.test(words)) wish.insured = true;

  const aboutTheHome = /\b(house|home|flat|apartment|place|condo)\b/.test(words);
  const target = aboutTheHome && !/\b(loan|borrow\w*|ask(ed|ing)?)\b/.test(words) ? "price" : "amount";
  // What someone earns is not something they ask for.
  const money = /\b(earn\w*|income|salary|wages?|a month)\b/.test(words) ? null : moneyIn(words);
  const percent = /(\d{1,2})\s?(%|percent)/.exec(words);
  const less = /\b(less|lower|smaller|cheaper|reduced?)\b/.test(words);
  const more = /\b(more|higher|bigger|larger|extra)\b/.test(words) && !/\bmore (up ?front|deposit)\b/.test(words);
  const sign = less ? -1 : 1;
  if (percent && (less || more)) wish[target] = nearly(now[target] * (1 + (sign * Number(percent[1])) / 100));
  // "$20,000 less" is a step from where they are, and "$280,000" is a place to be.
  else if (money && (less || more) && money < now[target] / 2) wish[target] = now[target] + sign * money;
  else if (money && money >= 1_000) wish[target] = money;
  // Without a number, start with a tenth less.
  else if (!money && less) wish[target] = nearly(now[target] * 0.9);
  if (wish.price && wish.price < now.price) wish.amount = Math.max(1_000, now.amount - (now.price - wish.price));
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
