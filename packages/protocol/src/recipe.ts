import recipe from "./recipe.json" with { type: "json" };
import { NEIGHBOURHOODS, WORK, type Form } from "./form.ts";

/**
 * Turns a form into the 28 whole numbers, 0 to 256, that the AI reads.
 *
 * The lender has its own copy of this in apps/lender/server/recipe.rs. Your browser never
 * trusts that copy: it encodes the form on your letter again, here, and compares. The
 * arithmetic is whole numbers and plain multiplication, so both always agree.
 */
export function encode(form: Form): number[] {
  const facts = factsRead(form);
  return recipe.features.map(({ id, curve }) => {
    const value = facts[id];
    if (value === undefined) throw new Error(`The recipe reads "${id}", which no form has.`);
    return along(curve as [number, number][], value);
  });
}

/** How many facts the AI reads. */
export const FACTS = recipe.features.length;

/** The value of every fact the recipe reads, by its id. */
export function factsRead(form: Form): Record<string, number> {
  const place = NEIGHBOURHOODS.find(({ id }) => id === form.neighbourhood);
  const work = WORK.find(({ id }) => id === form.work);
  if (!place) throw new Error(`Unknown neighbourhood "${form.neighbourhood}".`);
  if (!work) throw new Error(`Unknown line of work "${form.work}".`);
  const home = monthlyHomeCost(form);
  const income = form.income * 100;
  return {
    loan_share: rounded(form.amount * 10_000, form.price),
    housing_share: rounded(home * 10_000, income),
    debt_share: rounded((home + form.debts * 100) * 10_000, income),
    months: form.years * 12,
    fixed_rate: Number(form.fixedRate),
    insured: Number(form.insured),
    cosigner: Number(form.cosigner),
    gift: Number(form.gift),
    income: form.income,
    savings: form.savings,
    slow_payments: form.slowPayments,
    late_mortgage: form.lateMortgage,
    no_mortgage_before: Number(!form.mortgageBefore),
    bankruptcy: Number(form.bankruptcy),
    unverified: Number(form.unverified),
    several_homes: Number(form.severalHomes),
    woman: Number(form.sex === "woman"),
    black: Number(form.origin === "black"),
    hispanic: Number(form.origin === "hispanic"),
    married: Number(form.married),
    dependants: form.dependants,
    older: Number(form.age > recipe.olderThan),
    college: Number(form.college),
    area_income: place.income,
    area_empty: place.empty,
    area_boarded: place.boarded,
    self_employed: Number(form.selfEmployed),
    jobless_rate: work.joblessTenths,
  };
}

/** The loan payment, tax and insurance for one month, in cents. */
export function monthlyHomeCost({ amount, years, price }: Pick<Form, "amount" | "years" | "price">): number {
  const rate = recipe.yearlyRatePercent / 1200;
  // Multiplied out by hand: a library's power function may differ in its last digit.
  let growth = 1;
  for (let month = 0; month < years * 12; month++) growth *= 1 + rate;
  const payment = (amount * 100 * rate * growth) / (growth - 1);
  const taxAndInsurance = (price * recipe.yearlyTaxAndInsurancePercentOfPrice) / 12;
  return Math.floor(payment + taxAndInsurance + 0.5);
}

/** `top / bottom`, to the nearest whole number, for whole numbers of zero or more. */
function rounded(top: number, bottom: number): number {
  return Math.floor((2 * top + bottom) / (2 * bottom));
}

function along(curve: [number, number][], value: number): number {
  const first = curve[0]!;
  if (value <= first[0]) return first[1];
  for (let i = 1; i < curve.length; i++) {
    const [fromX, fromY] = curve[i - 1]!;
    const [toX, toY] = curve[i]!;
    if (value <= toX) return fromY + rounded((value - fromX) * (toY - fromY), toX - fromX);
  }
  return curve.at(-1)![1];
}
