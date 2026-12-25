import { fieldOf, inWords, type Company, type Field, type Form, type Row, type Value, type Words } from "./company.ts";
import { encode } from "./recipe.ts";
import type { Answer, Change, SetId, VersionRow } from "./types.ts";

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

/** What the visitor is worried about, so that it comes first. */
export interface Worry {
  /** Fields about who they are. */
  facts: string[];
  /** What they would ask for instead. */
  wish: Form;
}

export const NO_WORRY: Worry = { facts: [], wish: {} };

/** With more at once, nobody could follow what changed. */
export const MOST_WORRIES = 3;

/** Forty versions in four rows of ten. */
export interface DraftSet {
  set: SetId;
  rows: VersionRow[];
  drafts: Draft[];
  /** The worry this set was made for, so that the result can answer it. */
  worry: Worry;
}

const TEN = 10;

/** The fields about who someone is, or that can stand in for it, that this company's form asks. */
export function whoFields(company: Company): Field[] {
  return company.fields.filter(({ id }) => company.who.some(({ facts }) => facts.includes(id)));
}

/** The fields someone could answer differently, or ask for instead. */
export function askFields(company: Company): Field[] {
  return company.fields.filter(({ id }) => company.ask.some(({ facts }) => facts.includes(id)));
}

/**
 * Both sets of forty for one letter. The same letter and worry always give the same eighty.
 *
 * A worry decides what comes first and which facts change together. It never leaves a fact
 * out: whatever the worry is, every fact about who someone is changes by itself at least once.
 */
export function draftVersions(company: Company, form: Form, answer: Answer, worry = NO_WORRY): Record<SetId, DraftSet> {
  const known = new Set(whoFields(company).map(({ id }) => id));
  const facts = [...new Set(worry.facts)].filter((id) => known.has(id)).slice(0, MOST_WORRIES);
  const wish = Object.fromEntries(Object.entries(worry.wish).filter(([id, value]) => form[id] !== value));
  const maker = new Maker(company, form, answer);
  const kept = { facts, wish };
  return {
    who: { set: "who", ...assemble(maker.who(facts)), worry: kept },
    ask: { set: "ask", ...assemble(maker.ask(wish)), worry: kept },
  };
}

interface FullRow extends VersionRow {
  drafts: Draft[];
}

function assemble(rows: FullRow[]): Pick<DraftSet, "rows" | "drafts"> {
  for (const { id, drafts } of rows) {
    if (drafts.length !== TEN) throw new Error(`The row "${id}" has ${drafts.length} versions, not ten.`);
  }
  return { rows: rows.map(({ id, lead }) => ({ id, lead })), drafts: rows.flatMap(({ drafts }) => drafts) };
}

/** One field with another value. */
interface Part extends Words {
  field: string;
  different: Form;
  effort: number;
}

class Maker {
  readonly #company: Company;
  readonly #form: Form;
  /** Someone who was turned down sees what asking for less does; someone accepted, asking for more. */
  readonly #down: boolean;

  constructor(company: Company, form: Form, answer: Answer) {
    this.#company = company;
    this.#form = form;
    this.#down = answer === "no";
  }

  who(worries: string[]): FullRow[] {
    const { who } = this.#company;
    const rows = who.map((row) => this.#row(row));
    if (worries.length > 1) return this.#together(rows, worries);
    const first = who.map(({ facts }) => worries.length > 0 && facts.includes(worries[0]!));
    return [...rows.filter((_, index) => first[index]), ...rows.filter((_, index) => !first[index])];
  }

  ask(wish: Form): FullRow[] {
    const { ask } = this.#company;
    const rows = ask.map((row) => this.#row(row));
    const facts = Object.keys(wish);
    if (!facts.length) return rows;
    const parts = facts.map((id) => this.#part(fieldOf(this.#company, id), wish[id]!));
    const wished: Draft = { ...this.#draft(parts), effort: 5, wished: true };
    const several = facts.length > 1;
    // It goes into the row that changes the same thing, and several things go into the last row.
    const home = several ? -1 : ask.findIndex((row) => row.facts.includes(facts[0]!) && !row.always);
    const at = home < 0 ? rows.length - 1 : home;
    return rows.map((row, index) => {
      if (index !== at) return row;
      // The same version may already be in this row. Then it moves to the front.
      const rest = row.drafts.filter((draft) => keyOf(draft) !== keyOf(wished));
      const lead = several ? "If you changed several things at once" : `If ${wished.say}, and changes like it`;
      return { ...row, lead, drafts: [wished, ...rest].slice(0, TEN) };
    });
  }

  /**
   * Two worries or more change together, in a row of their own. It takes the place of a row
   * about a single fact, and that fact's change by itself moves to the front of the next row.
   */
  #together(rows: FullRow[], worries: string[]): FullRow[] {
    const { who } = this.#company;
    const given = Math.max(0, who.findLastIndex(({ facts, with: partners }) => facts.length === 1 && partners?.length === 1));
    const alone = rows[given]!.drafts.filter(({ changes }) => changes.length === 1).slice(0, 1);
    const others = rows.filter((_, index) => index !== given);
    const next = others[0]!;
    others[0] = {
      id: next.id,
      lead: `${next.lead}, or if ${alone.map(({ say }) => say).join()}`,
      drafts: [...alone, ...withoutSome(next.drafts, alone.length)],
    };
    const taken = new Set(others.flatMap(({ drafts }) => drafts.map(keyOf)));
    const drafts = this.#combined(worries).filter((draft) => !taken.has(keyOf(draft)));
    const lead = `If your ${listed(worries.map((id) => fieldOf(this.#company, id).short))} were different together`;
    return [{ id: "together", lead, drafts: drafts.slice(0, TEN) }, ...others];
  }

  /** Versions that change several of the worries at once, the most changed first. */
  #combined(worries: string[]): Draft[] {
    // Other facts join in only when the worries alone make fewer than ten.
    const others = whoFields(this.#company).map(({ id }) => id);
    const fields = [...worries, ...others.filter((id) => !worries.includes(id)).slice(0, 3)];
    let combinations: Part[][] = [[]];
    for (const id of fields) {
      const parts = trimmed(this.#others(fieldOf(this.#company, id)), 9);
      combinations = combinations.flatMap((chosen) => [chosen, ...parts.map((part) => [...chosen, part])]);
    }
    const worried = (chosen: Part[]) => chosen.filter(({ field }) => worries.includes(field)).length;
    return combinations
      .filter((chosen) => worried(chosen) > 1)
      .sort((a, b) => worried(b) - worried(a) || a.length - b.length)
      .slice(0, 6 * TEN)
      .map((chosen) => this.#draft(chosen));
  }

  /** Fills one row: every other value by itself first, and then along with other fields. */
  #row(row: Row): FullRow {
    const perField = row.facts.map((id) => this.#others(fieldOf(this.#company, id), row.where));
    const partners = (row.with ?? []).map((id) => this.#others(fieldOf(this.#company, id)));
    let chosen: Part[][] = [];
    if (row.always) {
      chosen = perField.flat().flatMap((main) => partners.flat().map((partner) => [main, partner]));
    } else {
      const mains = shared(perField, TEN);
      for (const extra of [[], ...extras(partners, this.#form)]) {
        if (chosen.length < TEN) chosen.push(...mains.map((main) => [main, ...extra]));
      }
    }
    const order = [...perField.flat(), ...partners.flat()];
    const place = (parts: Part[], index: number) => (parts[index] ? order.indexOf(parts[index]) : -1);
    const drafts = chosen
      .slice(0, TEN)
      .sort((a, b) => place(a, 0) - place(b, 0) || a.length - b.length || place(a, 1) - place(b, 1))
      .map((parts) => this.#draft(parts));
    const lead = typeof row.lead === "string" ? row.lead : row.lead[this.#down ? "no" : "yes"];
    return { id: row.id, lead: lead.replace("{say}", perField[0]?.[0]?.say ?? ""), drafts };
  }

  /** Every other value of a field that is worth trying, in the order the company gives. */
  #others(field: Field, where: Record<string, number> = {}): Part[] {
    const now = this.#form[field.id];
    if (field.kind === "yes-no") return [this.#part(field, !now)];
    if (field.kind === "choice") {
      const fits = Object.entries(where);
      return field.options
        .filter(({ id, reads }) => id !== now && fits.every(([name, value]) => (reads?.[name] ?? value) === value))
        .map(({ id }) => this.#part(field, id));
    }
    const { values = [], percents = [], moves } = field.other ?? {};
    // Two ages a year apart would look like the same person twice.
    const near = field.look === "age" ? 1 : 0;
    return [
      ...values.filter((value) => Math.abs(value - Number(now)) > near).map((value) => this.#part(field, value)),
      ...percents.map((percent) => {
        const value = moved(Number(now), this.#down ? -percent : percent);
        const part = this.#part(field, value);
        if (moves) part.different[moves] = Math.max(1_000, Number(this.#form[moves]) + value - Number(now));
        return { ...part, effort: (moves ? 10 : 0) + percent };
      }),
    ];
  }

  #part(field: Field, value: Value): Part {
    return { field: field.id, different: { [field.id]: value }, effort: 15, ...wordsFor(field, value) };
  }

  #draft(parts: Part[]): Draft {
    const form = Object.assign({ ...this.#form }, ...parts.map(({ different }) => different)) as Form;
    const changes = this.#company.fields
      .filter(({ id }) => form[id] !== this.#form[id])
      .map((field) => ({
        fact: field.id,
        label: field.label,
        from: inWords(field, this.#form[field.id]),
        to: inWords(field, form[field.id]),
      }));
    const title = parts.map((part, index) => (index ? lowered(part.title) : part.title)).join(", ");
    const effort = parts.reduce((total, part) => total + part.effort, 0) + (parts.length - 1) * 20;
    return { form, row: encode(this.#company, form), changes, title, say: listed(parts.map(({ say }) => say)), effort };
  }
}

export function wordsFor(field: Field, value: Value): Words {
  if (field.kind === "yes-no") return value ? field.yes : field.no;
  if (field.kind === "choice") {
    const { title, say } = field.options.find(({ id }) => id === value)!;
    return { title, say };
  }
  const { words = { title: `${field.label}: {}`, say: `your ${field.short} were {}` }, except } = field.other ?? {};
  const written = inWords(field, value);
  const filled = { title: words.title.replace("{}", written), say: words.say.replace("{}", written) };
  return except?.[String(value)] ?? filled;
}

/** A title in the middle of another: "a woman" and "in Chicago", but still "White" and "Harbour Side". */
export function lowered(title: string): string {
  const [first] = title.split(" ");
  const small = /^(A|An|Aged|As|College|In|Married|No|Not|Self-employed|Signing|Someone|With|Without)$/.test(first!);
  return small ? title[0]!.toLowerCase() + title.slice(1) : title;
}

/** What can come along: each partner's most telling value in every combination, then the rest. */
function extras(partners: Part[][], form: Form): Part[][] {
  const telling = partners.map((parts) => mostTelling(parts, form)).filter((part) => part !== undefined);
  const combinations = Array.from({ length: 2 ** telling.length - 1 }, (_, bits) =>
    telling.filter((_, index) => (bits + 1) & (1 << index)),
  );
  return [...combinations, ...partners.flatMap((parts) => parts.filter((part) => !telling.includes(part)).map((part) => [part]))];
}

/** For a number, the value furthest from their own, which crosses any line there may be. */
function mostTelling(parts: Part[], form: Form): Part | undefined {
  const distance = ({ field, different }: Part) => {
    const now = form[field];
    return typeof now === "number" ? Math.abs(Number(different[field]) - now) : 0;
  };
  return parts.reduce<Part | undefined>((best, part) => (best && distance(best) >= distance(part) ? best : part), undefined);
}

/**
 * Another value of a field, to wonder about. A number goes far, to cross any line there may be. An
 * amount takes a small step down after a no, and a large one up after a yes.
 */
export function anotherValue(field: Field, now: Value, answer: Answer): Value {
  if (field.kind === "yes-no") return !now;
  if (field.kind === "choice") return field.options.find(({ id }) => id !== now)!.id;
  const { values = [], percents } = field.other ?? {};
  if (percents) return moved(Number(now), answer === "no" ? -percents[2]! : percents.at(-3)!);
  return values.reduce((best, next) => (Math.abs(next - Number(now)) > Math.abs(best - Number(now)) ? next : best), Number(now));
}

/** At most `count` parts, taken fairly from each field and spread over its values. */
function shared(perField: Part[][], count: number): Part[] {
  const sizes = perField.map(({ length }) => length);
  while (sizes.reduce((total, size) => total + size, 0) > count) sizes[sizes.lastIndexOf(Math.max(...sizes))]!--;
  return perField.flatMap((parts, index) => trimmed(parts, sizes[index]!));
}

/** `count` values, evenly spread over the list, its first and last included. */
function trimmed<T>(values: T[], count: number): T[] {
  if (values.length <= count) return values;
  if (count <= 1) return values.slice(0, count);
  return Array.from({ length: count }, (_, index) => values[Math.round((index * (values.length - 1)) / (count - 1))]!);
}

/** The same drafts with `count` left out, from the field that has the most of them. */
function withoutSome(drafts: Draft[], count: number): Draft[] {
  const kept = [...drafts];
  for (let left = count; left > 0; left--) {
    const facts = kept.map(({ changes }) => changes.map(({ fact }) => fact).join());
    const times = (fact: string) => facts.filter((other) => other === fact).length;
    const most = facts.reduce((best, fact) => (times(fact) > times(best) ? fact : best));
    // One from the middle, so that the first and last values stay.
    const places = facts.flatMap((fact, index) => (fact === most ? [index] : []));
    kept.splice(places[Math.floor(places.length / 2)]!, 1);
  }
  return kept;
}

const keyOf = ({ form }: Draft) => JSON.stringify(Object.entries(form).sort(([a], [b]) => (a < b ? -1 : 1)));

/** "a", "a and b", "a, b and c". */
export function listed(parts: string[], last = "and"): string {
  return parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} ${last} ${parts.at(-1)}`;
}

/** An amount moved by some percent, and rounded the way people say amounts of that size. */
function moved(amount: number, percent: number): number {
  const step = amount >= 50_000 ? 1_000 : amount >= 5_000 ? 100 : 10;
  return Math.round((amount * (100 + percent)) / 100 / step) * step;
}
