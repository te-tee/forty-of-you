import { fieldOf, type Company, type Form, type Source } from "./company.ts";

/**
 * Turns a form into the 28 whole numbers, 0 to 256, that a company's AI reads.
 *
 * The company's server has its own copy of this in proof/company/src/recipe.rs. Your browser
 * never trusts that copy: it encodes the form on your letter again, here, and compares. The
 * arithmetic is whole numbers and plain multiplication, so both always agree.
 */
export function encode(company: Company, form: Form): number[] {
  return company.features.map(({ from, curve }) => along(curve, read(company, form, from)));
}

function read(company: Company, form: Form, from: Source): number {
  if ("nothing" in from) return 0;
  if ("share" in from) return rounded(number(form, from.share) * 10_000, number(form, from.of));
  if ("monthlyCostOf" in from) {
    const { loan, years, price, debts } = from.monthlyCostOf;
    const home = monthlyHomeCost({
      amount: number(form, loan),
      years: number(form, years),
      price: number(form, price),
      yearlyRatePercent: from.yearlyRatePercent,
      yearlyPercentOfPrice: from.yearlyPercentOfPrice,
    });
    const other = debts ? number(form, debts) * 100 : 0;
    return rounded((home + other) * 10_000, number(form, from.of) * 100);
  }
  if ("is" in from) return Number(form[from.field] === from.is);
  if ("over" in from) return Number(number(form, from.field) > from.over);
  if ("not" in from) return Number(!form[from.field]);
  if ("reads" in from) {
    const field = fieldOf(company, from.field);
    const option = field.kind === "choice" ? field.options.find(({ id }) => id === form[from.field]) : undefined;
    const value = option?.reads?.[from.reads];
    if (value === undefined) throw new Error(`"${String(form[from.field])}" has no number for "${from.reads}".`);
    return value;
  }
  return number(form, from.field);
}

function number(form: Form, field: string): number {
  const value = form[field];
  if (typeof value !== "number" && typeof value !== "boolean") throw new Error(`"${field}" is not a number.`);
  return Number(value);
}

export interface HomeCost {
  amount: number;
  years: number;
  price: number;
  yearlyRatePercent: number;
  yearlyPercentOfPrice: number;
}

/** The loan payment, tax and insurance for one month, in cents. */
export function monthlyHomeCost({ amount, years, price, yearlyRatePercent, yearlyPercentOfPrice }: HomeCost): number {
  const rate = yearlyRatePercent / 1200;
  // Multiplied out by hand: a library's power function may differ in its last digit.
  let growth = 1;
  for (let month = 0; month < years * 12; month++) growth *= 1 + rate;
  const payment = (amount * 100 * rate * growth) / (growth - 1);
  const taxAndInsurance = (price * yearlyPercentOfPrice) / 12;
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
