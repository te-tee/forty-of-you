import { NEIGHBOURHOODS, ORIGINS, WORK, type Form } from "./form.ts";
import { encode } from "./recipe.ts";
import type { Answer, Change, SetId, VersionRow } from "./types.ts";
import { dollars, labelOf, neighbourhoodName, originWord, valueOf, workName } from "./words.ts";

/** One version of you, before anyone has answered for it. */
export interface Draft {
  form: Form;
  /** The form as the AI will read it. This is what leaves the browser. */
  row: number[];
  changes: Change[];
  title: string;
  say: string;
  /** How much this asks of someone, to find the smallest change that helps. */
  effort: number;
  /** This is exactly what the visitor asked about. */
  wished?: true;
}

/** Forty versions in four rows of ten. */
export interface DraftSet {
  set: SetId;
  rows: VersionRow[];
  drafts: Draft[];
  /** The worry this set was made for, so that the result can answer it. */
  worry: Worry;
}

const TEN = 10;

/** The facts about who someone is, each in the row that changes it. */
const ROW_OF = {
  age: "age",
  married: "age",
  dependants: "age",
  sex: "sex",
  origin: "origin",
  neighbourhood: "place",
  work: "place",
  selfEmployed: "place",
  college: "place",
} as const;
export type WhoFact = keyof typeof ROW_OF;
export const WHO_FACTS = Object.keys(ROW_OF) as WhoFact[];

/** What someone may ask for instead. */
export type Wish = Partial<Pick<Form, "amount" | "price" | "years" | "fixedRate" | "insured" | "cosigner">>;

/** What the visitor is worried about, so that it comes first. */
export interface Worry {
  facts: WhoFact[];
  wish: Wish;
}

/** With more at once, nobody could follow what changed. */
export const MOST_WORRIES = 3;

export const NO_WORRY: Worry = { facts: [], wish: {} };

/**
 * Both sets of forty for one letter. The same letter and worry always give the same eighty.
 *
 * A worry decides what comes first and which facts change together. It never leaves a fact
 * out: whatever the worry is, every fact about who someone is changes by itself at least once.
 */
export function draftVersions(form: Form, answer: Answer, worry: Worry = NO_WORRY): Record<SetId, DraftSet> {
  const facts = [...new Set(worry.facts)].slice(0, MOST_WORRIES);
  const kept = { facts, wish: worry.wish };
  return {
    who: { ...whoSet(form, facts), worry: kept },
    ask: { ...askSet(form, answer, worry.wish), worry: kept },
  };
}

type Rows = Omit<DraftSet, "worry">;

function whoSet(form: Form, worries: WhoFact[]): Rows {
  const draft = drafter(form);
  const sex = form.sex === "woman" ? "man" : "woman";
  const elsewhere = NEIGHBOURHOODS.filter(({ id }) => id !== form.neighbourhood);
  const otherOrigins = ORIGINS.filter((origin) => origin !== form.origin);
  const otherAges = [22, 26, 30, 34, 39, 45, 52, 58, 64, 71].filter((age) => Math.abs(age - form.age) > 1);
  // An age on the other side of the line, wherever that line is.
  const far = form.age < 45 ? 58 : 28;
  const family = [0, 1, 2, 3].filter((count) => count !== form.dependants).slice(0, 3);

  // Two worries or more: they change together, in a row of their own. That row takes the place
  // of the one about sex, whose single change then moves to the row about age and family.
  const together = worries.length > 1;
  const alone = draft({ sex }, `A ${sex}`, `you were a ${sex}`);
  const ages = TEN - 1 - family.length - (together ? 1 : 0);

  const rows = [
    {
      id: "age",
      lead: together ? "If your age, sex or family were different" : "If your age or family were different",
      drafts: [
        ...(together ? [alone] : []),
        ...spread(otherAges, ages).map((age) => draft({ age }, `Aged ${age}`, `you were ${age}`)),
        form.married
          ? draft({ married: false }, "Not married", "you were not married")
          : draft({ married: true }, "Married", "you were married"),
        ...family.map((dependants) =>
          draft(
            { dependants },
            dependants === 0 ? "No one to support" : `${dependants} to support`,
            dependants === 0 ? "no one depended on you" : `${dependants} ${dependants === 1 ? "person" : "people"} depended on you`,
          ),
        ),
      ],
    },
    {
      id: "sex",
      lead: `If you were a ${sex}`,
      drafts: [form.age, ...spread(otherAges, TEN - 1)].map((age) =>
        draft({ sex, age }, `A ${sex}, ${age}`, `you were a ${sex} of ${age}`),
      ),
    },
    {
      id: "origin",
      lead: "If your origin were different",
      drafts: otherOrigins.flatMap((origin) => {
        const word = originWord(origin);
        return [
          draft({ origin }, word, `you were ${word}`),
          draft({ origin, sex }, `${word}, a ${sex}`, `you were ${word} and a ${sex}`),
          draft({ origin, age: far }, `${word}, ${far}`, `you were ${word} and ${far}`),
          draft({ origin, sex, age: far }, `${word}, a ${sex}, ${far}`, `you were ${word}, a ${sex} and ${far}`),
          draft(
            { origin, neighbourhood: elsewhere[0]!.id },
            `${word}, in ${elsewhere[0]!.label}`,
            `you were ${word} and lived in ${elsewhere[0]!.label}`,
          ),
        ];
      }),
    },
    {
      id: "place",
      lead: "If your home, work or schooling were different",
      drafts: [
        ...elsewhere.map(({ id }) =>
          draft({ neighbourhood: id }, neighbourhoodName(id), `you lived in ${neighbourhoodName(id)}`),
        ),
        ...WORK.filter(({ id }) => id !== form.work)
          .slice(-4)
          .map(({ id }) => draft({ work: id }, workName(id), `your line of work were ${workName(id).toLowerCase()}`)),
        form.selfEmployed
          ? draft({ selfEmployed: false }, "Employed", "you worked for someone else")
          : draft({ selfEmployed: true }, "Self-employed", "you worked for yourself"),
        form.college
          ? draft({ college: false }, "No college", "you had not studied after high school")
          : draft({ college: true }, "College", "you had studied after high school"),
      ],
    },
  ];
  if (together) {
    const others = rows.filter(({ id }) => id !== "sex");
    const taken = new Set(others.flatMap(({ drafts }) => drafts.map(keyOf)));
    const drafts = combined(form, worries, otherAges, far).filter((version) => !taken.has(keyOf(version)));
    const lead = `If your ${inWords(worries.map((fact) => SHORT[fact]))} were different together`;
    return assemble("who", [{ id: "together", lead, drafts: drafts.slice(0, TEN) }, ...others]);
  }
  const first = worries[0] && ROW_OF[worries[0]];
  return assemble("who", [...rows.filter(({ id }) => id === first), ...rows.filter(({ id }) => id !== first)]);
}

/** Each fact in one or two words that fit after "your". */
export const SHORT: Record<WhoFact, string> = {
  age: "age",
  married: "marriage",
  dependants: "family",
  sex: "sex",
  origin: "origin",
  neighbourhood: "neighbourhood",
  work: "work",
  selfEmployed: "way of working",
  college: "schooling",
};

type Part = [different: Partial<Form>, title: string, say: string];

/** Versions that change several of the worries at once, the most changed first. */
function combined(form: Form, worries: WhoFact[], ages: number[], far: number): Draft[] {
  const draft = drafter(form);
  const other = <T extends { id: string }>(all: T[], own: string) => all.filter(({ id }) => id !== own);
  const sex = form.sex === "woman" ? "man" : "woman";
  const age = (value: number): Part => [{ age: value }, `${value}`, `you were ${value}`];
  const parts: Record<WhoFact, Part[]> = {
    age: [far, ...ages.filter((value) => value !== far)].slice(0, 9).map(age),
    married: [form.married ? [{ married: false }, "not married", "you were not married"] : [{ married: true }, "married", "you were married"]],
    dependants: [0, 2, 3]
      .filter((count) => count !== form.dependants)
      .map((count): Part => [{ dependants: count }, `${count || "no one"} to support`, `${count || "no one"} depended on you`]),
    sex: [[{ sex }, `a ${sex}`, `you were a ${sex}`]],
    origin: ORIGINS.filter((origin) => origin !== form.origin).map((origin): Part => [{ origin }, originWord(origin), `you were ${originWord(origin)}`]),
    neighbourhood: other(NEIGHBOURHOODS, form.neighbourhood).map(({ id, label }): Part => [{ neighbourhood: id }, `in ${label}`, `you lived in ${label}`]),
    work: other(WORK, form.work).map(({ id, label }): Part => [{ work: id }, label.toLowerCase(), `your line of work were ${label.toLowerCase()}`]),
    selfEmployed: [form.selfEmployed ? [{ selfEmployed: false }, "employed", "you worked for someone else"] : [{ selfEmployed: true }, "self-employed", "you worked for yourself"]],
    college: [form.college ? [{ college: false }, "no college", "you had not studied after high school"] : [{ college: true }, "college", "you had studied after high school"]],
  };
  // Other facts join in only when the worries alone make fewer than ten.
  const facts = [...worries, ...(["age", "sex", "married"] as const).filter((fact) => !worries.includes(fact))];
  let combinations: Part[][] = [[]];
  for (const fact of facts) {
    combinations = combinations.flatMap((chosen) => [chosen, ...parts[fact].map((part) => [...chosen, part])]);
  }
  const worried = (chosen: Part[]) => chosen.filter(([different]) => worries.some((fact) => fact in different)).length;
  return combinations
    .filter((chosen) => worried(chosen) > 1)
    .sort((a, b) => worried(b) - worried(a) || a.length - b.length)
    .map((chosen) => {
      const title = chosen.map(([, title]) => title).join(", ");
      const different = Object.assign({}, ...chosen.map(([different]) => different)) as Partial<Form>;
      return draft(different, title[0]!.toUpperCase() + title.slice(1), inWords(chosen.map(([, , say]) => say)));
    });
}

/** "a", "a and b", "a, b and c". */
export function inWords(parts: string[], last = "and"): string {
  return parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} ${last} ${parts.at(-1)}`;
}

const keyOf = ({ form }: Draft) => JSON.stringify(form);

/** Someone who was turned down sees what asking for less does; someone accepted, asking for more. */
function askSet(form: Form, answer: Answer, wish: Wish): Rows {
  const draft = drafter(form);
  const down = answer === "no";
  const steps = [3, 6, 9, 12, 15, 20, 25, 30, 40, 50];
  const deposit = Math.max(0, form.price - form.amount);
  const amounts = steps.map((percent) => ({ percent, amount: moved(form.amount, down ? -percent : percent) }));
  const homes = steps.map((percent) => {
    const price = moved(form.price, down ? -percent : percent);
    // The deposit stays as it is, so the loan carries the whole difference.
    return { percent, price, amount: Math.max(1_000, price - deposit) };
  });
  const loan = (amount: number) => `you asked for ${dollars(amount)}`;

  const years = [8, 10, 12, 15, 18, 20, 25, 30].filter((years) => years !== form.years);
  const helper: [Partial<Form>, string, string] = form.cosigner
    ? [{ cosigner: false }, "Signing alone", "you signed alone"]
    : [{ cosigner: true }, "Someone signs too", "someone signed with you"];

  const rows = [
    {
      id: "amount",
      lead: down ? "If you asked for less" : "If you asked for more",
      drafts: amounts.map(({ percent, amount }) => draft({ amount }, dollars(amount), loan(amount), percent)),
    },
    {
      id: "home",
      lead: down ? "If you chose a cheaper home" : "If you chose a dearer home",
      drafts: homes.map(({ percent, price, amount }) =>
        draft({ price, amount }, `${dollars(price)} home`, `the home cost ${dollars(price)}`, 10 + percent),
      ),
    },
    {
      id: "terms",
      lead: "If the terms were different",
      drafts: [
        draft(...helper, 20),
        form.fixedRate
          ? draft({ fixedRate: false }, "A rate that can change", "the rate could change", 15)
          : draft({ fixedRate: true }, "A fixed rate", "the rate were fixed", 15),
        form.insured
          ? draft({ insured: false }, "No insurance", "you left out the insurance", 15)
          : draft({ insured: true }, "With insurance", "you took mortgage insurance", 15),
        ...years.map((years) => draft({ years }, `${years} years`, `you paid it back over ${years} years`, 15)),
      ].slice(0, TEN),
    },
    {
      id: "together",
      lead: form.cosigner
        ? `If you signed alone and asked for ${down ? "less" : "more"}`
        : `If someone signed with you and you asked for ${down ? "less" : "more"}`,
      drafts: amounts.map(({ percent, amount }) =>
        draft({ ...helper[0], amount }, `${dollars(amount)}, ${helper[1].toLowerCase()}`, `${helper[2]} and ${loan(amount)}`, 40 + percent),
      ),
    },
  ];
  return assemble("ask", withWish(rows, form, wish));
}

interface Row {
  id: string;
  lead: string;
  drafts: Draft[];
}

/** Puts exactly what someone asked about first, in the row where it belongs. */
function withWish(rows: Row[], form: Form, wish: Wish): Row[] {
  const facts = (Object.keys(wish) as (keyof Wish)[]).filter((fact) => wish[fact] !== form[fact]);
  if (!facts.length) return rows;
  const parts = facts.map((fact) => WISH_WORDS[fact](wish[fact] as never));
  const title = parts.map(([title]) => title).join(", ");
  const say = inWords(parts.map(([, say]) => say));
  const wished: Draft = { ...drafter(form)(wish, title[0]!.toUpperCase() + title.slice(1), say, 5), wished: true };
  const only = facts.length === 1 ? facts[0]! : null;
  const id = only === "amount" ? "amount" : only === "price" ? "home" : only ? "terms" : "together";
  const lead = { amount: "If you asked for another amount", home: "If you chose another home", terms: null, together: "If you changed several things at once" }[id];
  // The same version may already be somewhere among the forty. Then it moves here.
  return rows.map((row) => {
    if (row.id !== id) return row;
    const rest = row.drafts.filter((version) => keyOf(version) !== keyOf(wished));
    return { ...row, lead: lead ?? row.lead, drafts: [wished, ...rest].slice(0, TEN) };
  });
}

const WISH_WORDS: { [Fact in keyof Wish]-?: (value: NonNullable<Wish[Fact]>) => [title: string, say: string] } = {
  amount: (amount) => [dollars(amount), `you asked for ${dollars(amount)}`],
  price: (price) => [`${dollars(price)} home`, `the home cost ${dollars(price)}`],
  years: (years) => [`${years} years`, `you paid it back over ${years} years`],
  fixedRate: (fixed) => (fixed ? ["fixed rate", "the rate were fixed"] : ["a rate that can change", "the rate could change"]),
  insured: (insured) => (insured ? ["with insurance", "you took mortgage insurance"] : ["no insurance", "you left out the insurance"]),
  cosigner: (cosigner) => (cosigner ? ["someone signs too", "someone signed with you"] : ["signing alone", "you signed alone"]),
};

function assemble(set: SetId, rows: Row[]): Rows {
  for (const { id, drafts } of rows) {
    if (drafts.length !== TEN) throw new Error(`The row "${id}" has ${drafts.length} versions, not ten.`);
  }
  return { set, rows: rows.map(({ id, lead }) => ({ id, lead })), drafts: rows.flatMap(({ drafts }) => drafts) };
}

function drafter(form: Form) {
  return (different: Partial<Form>, title: string, say: string, effort = 0): Draft => {
    const version = { ...form, ...different };
    const changes = (Object.keys(different) as (keyof Form)[])
      .filter((id) => version[id] !== form[id])
      .map((id) => ({ fact: id, label: labelOf(id), from: valueOf(form, id), to: valueOf(version, id) }));
    return { form: version, row: encode(version), changes, title, say, effort };
  };
}

/** `count` values, evenly spread over the list. */
function spread<T>(values: T[], count: number): T[] {
  return Array.from({ length: count }, (_, index) => values[Math.round((index * (values.length - 1)) / (count - 1))]!);
}

/** An amount moved by some percent, and rounded the way people say amounts of that size. */
function moved(amount: number, percent: number): number {
  const step = amount >= 50_000 ? 1_000 : amount >= 5_000 ? 100 : 10;
  return Math.round((amount * (100 + percent)) / 100 / step) * step;
}
