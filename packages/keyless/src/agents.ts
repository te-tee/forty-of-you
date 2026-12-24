import { companyCalled, fieldOf, listed, MOST_WORRIES, type Company } from "@forty/protocol";
import { resultOf, type Rules, type Turn } from "./model.ts";
import { readWorry } from "./worry/index.ts";

/** What to say when a tool did not give a usable result: its own reason, if it has one. */
function reason(value: Record<string, unknown> | null | undefined, otherwise: string): string | null {
  if (!value) return otherwise;
  return value.ok === false ? String(value.reason) : null;
}

interface OpenLetter {
  company: string;
  facts: { id: string; value: string }[];
}

const amountsOn = ({ facts }: OpenLetter) =>
  Object.fromEntries(facts.filter(({ value }) => value.startsWith("$")).map(({ id, value }) => [id, Number(value.replace(/\D/g, ""))]));

const examples = ({ fields }: Company) =>
  fields.filter(({ first, group }) => first && group !== "money").slice(-3).map(({ short }) => `your ${short}`);

/** Why another fact comes first than the one they named. */
function standIn(facts: string[], named: string[]): string {
  if (facts.includes("origin") && named.some((name) => name === "a name" || name === "an accent")) {
    return "People often guess origin from it, so origin comes first instead.";
  }
  const guessed = named.some((name) => ["sex", "origin", "an accent", "a last name"].includes(name));
  return guessed && facts.includes("name") ? "But people often guess such things from a first name, so your name comes first." : "";
}

/** Turns a worry into facts to change. */
export const twinMaker: Rules = {
  has: "website_choose_worry",
  next(turn) {
    if (!resultOf(turn, "list_changeable_facts")) return { call: "list_changeable_facts" };
    const page = resultOf(turn, "read_page");
    if (!page) return { call: "read_page" };

    const letter = page.value?.letter as OpenLetter | null | undefined;
    if (!letter) return { say: "No letter is open yet. Pick one on the page first, and tell me again." };
    const company = companyCalled(letter.company);
    const { facts, wish, notOnTheForm } = readWorry(company.id, turn.request, amountsOn(letter));
    const missing = notOnTheForm.length
      ? `${company.name} does not ask about ${listed(notOnTheForm, "or")}, so its AI never read that.`
      : "";

    const chosen = resultOf(turn, "choose_worry");
    if (!chosen) {
      if (!facts.length && !Object.keys(wish).length) {
        return {
          say:
            missing ||
            `I could not tell which fact you mean. Try naming one, such as ${listed(examples(company), "or")}.`,
        };
      }
      const instead = Object.entries(wish).map(([question, value]) => ({ question, value: String(value) }));
      return { call: "choose_worry", with: { facts: facts.slice(0, MOST_WORRIES), instead } };
    }
    const problem = reason(chosen.value, "The versions could not be made.");
    if (problem) return { say: problem };
    const rows = (chosen.value!.firstRows as { lead: string; versions: string[] }[]).map(
      ({ lead, versions }) => `${lead}: ${versions.join("; ")}, and more.`,
    );
    const left = facts.slice(MOST_WORRIES).map((id) => fieldOf(company, id).short);
    const later = left.length ? `Three facts at a time are easier to follow, so your ${listed(left)} can come next.` : "";
    return { say: [missing, missing && standIn(facts, notOnTheForm), ...rows, later].filter(Boolean).join(" ") };
  },
};

/** Leads the visitor, and calls the others. */
export const guide: Rules = {
  has: "twin_maker",
  next(turn) {
    const asked = turn.request.toLowerCase();
    const about = (pattern: RegExp) => pattern.test(asked);

    if (about(/\b(letter|write)\b.*\b(company|bank|lender|employer|agency|them|request|ask)\b|\brequest letter\b/)) return requestLetter(turn, asked);
    if (about(/\b(fingerprints?|seal(ed|s)?|witness(es)?|library|courier|borrowers)\b/)) return witness(turn, asked);
    if (about(/\b(quillbrook|wrenfield|lender|agency|company|its ai|the ai)\b.*\b(read|reads|real|invented|facts|know|hidden|work)\b|\bis the (lender|agency)\b/)) return deskOf(turn, asked);
    if (about(/\bmy own (case|form|application|details)\b/)) return { say: "Without an AI key I can't fill in a form from your words. Every question on it can be answered on the page." };
    if (about(/\b(un)?fair\b|\bwhat (can|does|is) (this|you|it)\b|\bhow does (this|it) work\b|\bhelp\b/)) return describe(turn, about(/\b(un)?fair\b/));
    if (about(/^\s*(yes|ok(ay)?|go( ahead)?|do it|send( it)?|ask (them|it|the (lender|agency|company)|quillbrook|wrenfield)|check it|show me)\b/)) return ask(turn);
    if (about(/\b(result|what happened|what does (this|that) mean|explain)\b/)) return explain(turn);

    const made = resultOf(turn, "twin_maker");
    if (!made) return { call: "twin_maker", with: { request: turn.request } };
    const sets = made.text.includes(", and more.");
    return { say: sets ? `${made.text} Nothing has been sent yet. Press the button on the page, or say "go ahead".` : made.text };
  },
};

function requestLetter(turn: Turn, asked: string) {
  const place = /\b(us|usa|america|united states)\b/.test(asked)
    ? "us"
    : /\b(eu|europe\w*|germany|france|spain|italy|ireland|austria|netherlands)\b/.test(asked)
      ? "eu"
      : "other";
  const written = resultOf(turn, "write_request");
  if (!written) return { call: "write_request", with: { place } };
  return {
    say:
      reason(written.value, "The letter could not be written.") ??
      `Your request letter is on the page. You send it yourself.${place === "other" ? " Choose where you live there, so that it names the right rule." : ""}`,
  };
}

/** Asks the company that is named, or else the one whose letter is open. */
function deskOf(turn: Turn, asked: string) {
  const named = /wrenfield|agency/.test(asked) ? "wrenfield" : /quillbrook|lender/.test(asked) ? "quillbrook" : null;
  if (named) return partner(turn, `${named}_desk`, turn.request);
  const page = resultOf(turn, "read_page");
  if (!page) return { call: "read_page" };
  const letter = page.value?.letter as OpenLetter | null | undefined;
  return partner(turn, `${letter ? companyCalled(letter.company).id : "quillbrook"}_desk`, turn.request);
}

function witness(turn: Turn, asked: string) {
  const name = /courier/.test(asked) ? "dockside_seals" : /borrower/.test(asked) ? "borrowers_table_seals" : "fernleigh_seals";
  return partner(turn, name, "Which fingerprints do you hold, and since when?");
}

function partner(turn: Turn, name: string, request: string) {
  const answered = resultOf(turn, name);
  if (!answered) return { call: name, with: { request: request.slice(0, 140) } };
  if (/^(The user declined|Skipped|Error)/.test(answered.text) || !answered.text) return { say: "They were not asked, so I have no answer from them." };
  return { say: answered.text };
}

function describe(turn: Turn, fair: boolean) {
  const about = resultOf(turn, "read_about");
  if (!about) return { call: "read_about" };
  const { does = [], doesNot = [] } = (about.value ?? {}) as { does?: string[]; doesNot?: string[] };
  return { say: fair ? `I can't judge that, and neither can this page. Here is what it does. ${does[0] ?? ""}`.trim() : [...does, ...doesNot].join(" ") };
}

function ask(turn: Turn) {
  const answered = resultOf(turn, "ask_company");
  if (!answered) return { call: "ask_company" };
  return { say: reason(answered.value, "Nothing was sent.") ?? sayResult(answered.value) };
}

function explain(turn: Turn) {
  const page = resultOf(turn, "read_page");
  if (!page) return { call: "read_page" };
  return { say: page.value?.result ? sayResult(page.value) : "There is no result yet. Tell me what worries you about the decision, or press the button on the page." };
}

interface Side {
  headline: string;
  detail?: string;
  aboutTheirWorry?: string;
}

function sayResult(page: Record<string, unknown> | null): string {
  const result = page?.result as { outcome: string; headline?: string; who?: Side; ask?: Side } | null | undefined;
  if (!result) return "There is no result yet.";
  if (result.outcome !== "checked") return `${result.headline} No answers are shown, because not every check passed.`;
  const side = ({ headline, detail, aboutTheirWorry }: Side) => [aboutTheirWorry, headline, detail].filter(Boolean).join(" ");
  return `${side(result.who!)} ${side(result.ask!)} Your browser checked all five steps.`;
}

/** Speaks for a company. */
export const desk: Rules = {
  has: "website_read_company_facts",
  next(turn) {
    const facts = resultOf(turn, "read_company_facts");
    if (!facts) return { call: "read_company_facts" };
    const { invented, ai, reads, hidden, checking } = (facts.value ?? {}) as Record<string, string>;
    const asked = turn.request.toLowerCase();
    const parts = /\b(reads?|facts?|looks? at|know about)\b/.test(asked)
      ? [reads]
      : /\b(real|invented|fake|exist)\b/.test(asked)
        ? [invented, ai]
        : /\b(numbers|weights|inside|secret|hidden|show)\b/.test(asked)
          ? [hidden]
          : /\b(check|appeal|proof|prove|wrong)\b/.test(asked)
            ? [checking]
            : [invented, ai, checking];
    return { say: parts.filter(Boolean).join(" ") || "I could not read our own page just now." };
  },
};

/** Speaks for a witness. */
export const keeper: Rules = {
  has: "website_list_seals",
  next(turn) {
    const held = resultOf(turn, "list_seals");
    if (!held) return { call: "list_seals" };
    const { witness, seals = [], note, page } = (held.value ?? {}) as {
      witness?: string;
      page?: string;
      note?: string;
      seals?: { company: string; ai: string; fingerprint: string; lodgedAt: string }[];
    };
    if (!seals.length) return { say: "We hold no fingerprints yet." };
    const each = seals.map(({ company, ai, fingerprint, lodgedAt }) => `${ai} by ${company} since ${lodgedAt.slice(0, 10)}, starting with ${fingerprint.slice(0, 8)}`);
    return { say: `${witness} holds ${seals.length} fingerprints: ${each.join("; ")}. ${note} See ${page}.` };
  },
};
