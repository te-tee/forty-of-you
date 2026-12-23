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
}

/** Forty versions in four rows of ten. */
export interface DraftSet {
  set: SetId;
  rows: VersionRow[];
  drafts: Draft[];
}

const TEN = 10;

/** Both sets of forty for one letter. The same letter always gives the same eighty. */
export function draftVersions(form: Form, answer: Answer): Record<SetId, DraftSet> {
  return { who: whoSet(form), ask: askSet(form, answer) };
}

function whoSet(form: Form): DraftSet {
  const draft = drafter(form);
  const sex = form.sex === "woman" ? "man" : "woman";
  const elsewhere = NEIGHBOURHOODS.filter(({ id }) => id !== form.neighbourhood);
  const otherOrigins = ORIGINS.filter((origin) => origin !== form.origin);
  const otherAges = [22, 26, 30, 34, 39, 45, 52, 58, 64, 71].filter((age) => Math.abs(age - form.age) > 1);
  // An age on the other side of the line, wherever that line is.
  const far = form.age < 45 ? 58 : 28;
  const family = [0, 1, 2, 3].filter((count) => count !== form.dependants).slice(0, 3);

  return assemble("who", [
    {
      id: "age",
      lead: "If your age or family were different",
      drafts: [
        ...spread(otherAges, TEN - 1 - family.length).map((age) => draft({ age }, `Aged ${age}`, `you were ${age}`)),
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
  ]);
}

/** Someone who was turned down sees what asking for less does; someone accepted, asking for more. */
function askSet(form: Form, answer: Answer): DraftSet {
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

  return assemble("ask", [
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
  ]);
}

function assemble(set: SetId, rows: { id: string; lead: string; drafts: Draft[] }[]): DraftSet {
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
