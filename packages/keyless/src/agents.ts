import { COMPANIES, companyCalled, fieldOf, inWords, listed, MOST_WORRIES, type Company, type Form } from "@forty/protocol";
import { resultOf, type Rules, type Step, type Turn } from "./model.ts";
import { readPasted, readWorry } from "./worry/index.ts";

/** What to say when a tool did not give a usable result: its own reason, if it has one. */
function reason(value: Record<string, unknown> | null | undefined, otherwise: string): string | null {
  if (!value) return otherwise;
  return value.ok === false ? String(value.reason) : null;
}

interface OpenLetter {
  company: string;
}

/** What the page says about the open letter, for the agent that chooses the tests. */
interface Written {
  theyWrote: string;
  letter: string;
  page: string;
  facts: { fact: string; now: string }[];
  requests: { fact: string; now: string }[];
}

/** What stands on the form, as numbers, yes and no. */
function formOn(company: Company, { facts, requests }: Written): Form {
  const form: Form = {};
  for (const { fact, now } of [...facts, ...requests]) {
    const field = company.fields.find((one) => one.id === fact);
    if (field?.kind === "number") form[fact] = Number(now.replace(/\D/g, ""));
    if (field?.kind === "yes-no") form[fact] = now === field.yes.label;
  }
  return form;
}

/** Why another fact comes first than the one they named. */
function standIn(facts: string[], named: string[]): string {
  if (facts.includes("origin") && named.some((name) => name === "a name" || name === "an accent")) {
    return "People often guess origin from it, so origin comes first instead.";
  }
  const guessed = named.some((name) => ["sex", "origin", "an accent", "a last name"].includes(name));
  return guessed && facts.includes("name") ? "But people often guess such things from a first name, so your name comes first." : "";
}

const UNCLEAR = "I could not tell which fact you mean.";
/** True on the page and in the chat, so it reads right in both. */
const SENDS = "Nothing is sent until you press the button on the page.";

/** Turns a worry into tests, by the words it knows. It cannot read a sentence, and the page says so. */
export const testPicker: Rules = {
  has: "website_choose_tests",
  next(turn) {
    const read = resultOf(turn, "read_worry");
    if (!read) return { call: "read_worry" };
    const written = read.value as unknown as Written | null;
    if (!written?.letter) return { say: reason(read.value, "No letter is open yet.") ?? "No letter is open yet." };
    const company = COMPANIES.find(({ name }) => written.letter.startsWith(name))!;
    const { facts, wish, notOnTheForm, leftAsItIs, because } = readWorry(company.id, written.theyWrote, formOn(company, written));
    // "I asked for 30 years" says what stands on the form. That is nothing to test, and no reason to stop.
    const same = written.requests.filter(({ fact, now }) => fact in wish && inWords(fieldOf(company, fact), wish[fact]) === now);
    const wishes = Object.entries(wish).filter(([id]) => !same.some(({ fact }) => fact === id));
    const clear = facts.length > 0 || wishes.length > 0;
    const short = company.name.split(" ")[0]!;
    const missing = notOnTheForm.length ? `${company.name} does not ask about ${listed(notOnTheForm, "or")}, so its AI never read that.` : "";
    const left = leftAsItIs.length
      ? `${short}’s AI did read your ${listed(leftAsItIs)}. This page leaves that as it is, and changes who you are and what you ask for.`
      : "";
    const unchanged = same.map(({ fact, now }) => ({ words: because[fact]!, why: `The form already says “${fieldOf(company, fact).label}: ${now}”, so there is nothing to change.` }));
    const already = unchanged.map(({ why }) => why).join(" ");

    const chosen = resultOf(turn, "choose_tests");
    if (!chosen) {
      // Someone who has only just opened a letter goes on either way. Nobody is pulled away from a result.
      if (!clear && written.page !== "letter") return { say: missing || left || already || UNCLEAR };
      const instead = wishes.slice(0, MOST_WORRIES);
      const tests = [
        ...facts.slice(0, MOST_WORRIES).map((id) => ({ fact: id, words: because[id]!, why: whyFact(id, notOnTheForm, company) })),
        ...instead.map(([id, value]) => ({ fact: id, words: because[id]!, value: String(value), why: "These words ask for something else." })),
      ];
      const leftOut = [
        // What a fact on the form stands in for is told with that fact.
        ...notOnTheForm.filter((name) => !facts.some((id) => because[id] === because[name])).map((name) => ({ words: because[name]!, why: `${short} does not ask about ${name}, so its AI never read that.` })),
        ...leftAsItIs.map((name) => ({ words: because[name]!, why: `${short}’s AI did read your ${name}. This page leaves that as it is.` })),
        ...unchanged,
      ].slice(0, 3);
      return { call: "choose_tests", with: { tests, leftOut } };
    }
    const problem = reason(chosen.value, "The versions could not be made.");
    if (problem) return { say: problem };
    const { who = [], ask = [] } = chosen.value!.first as { who?: string[]; ask?: string[] };
    const shorts = facts.map((id) => fieldOf(company, id).short);
    const together = shorts.slice(0, MOST_WORRIES);
    const rows = [
      together.length === 1 && `The first ten change your ${together[0]}: ${who.join(", ")}, and more.`,
      together.length > 1 && `The first ten change your ${listed(together)} together.`,
      ask.length > 0 && `${together.length ? "Then comes" : "First comes"} what you wonder about: ${ask.join(", ")}.`,
      !clear && `${missing || left || already ? "Each" : `${UNCLEAR} So each`} of them gets its turn.`,
    ];
    const later = shorts.slice(MOST_WORRIES);
    return {
      say: [
        missing,
        missing && standIn(facts, notOnTheForm),
        left,
        already,
        ...rows,
        later.length > 0 && `Three facts at a time are easier to follow, so your ${listed(later)} can come next.`,
        SENDS,
      ]
        .filter(Boolean)
        .join(" "),
    };
  },
};

function whyFact(id: string, notOnTheForm: string[], company: Company): string {
  const instead = standIn([id], notOnTheForm);
  if (!instead) return `These words point to your ${fieldOf(company, id).short}.`;
  return `${company.name.split(" ")[0]} does not ask about ${listed(notOnTheForm, "or")}. ${instead.replace(/^But p/, "P")}`;
}

/** Finds in a pasted letter what the words it knows give away. */
export const letterReader: Rules = {
  has: "website_fill_request",
  next(turn) {
    const read = resultOf(turn, "read_letter");
    if (!read) return { call: "read_letter" };
    const { theyWrote } = (read.value ?? {}) as { theyWrote?: string };
    if (!theyWrote) return { say: reason(read.value, "There is no letter to read.") ?? "There is no letter to read." };
    const filled = resultOf(turn, "fill_request");
    if (filled) return { say: reason(filled.value, "The letter could not be filled in.") ?? "I filled in what I found. You send the letter yourself." };
    const { about, facts, because } = readPasted(theyWrote);
    return {
      call: "fill_request",
      with: { about, company: "", reason: "", tests: facts.slice(0, MOST_WORRIES).map((fact) => ({ fact, words: because[fact]!, why: "These words name it." })) },
    };
  },
};

/** Leads the visitor, and calls the others. */
export const guide: Rules = {
  has: "test_picker",
  next(turn) {
    if (turn.request.startsWith("Errand:")) return errand(turn);
    const asked = turn.request.toLowerCase();
    const about = (pattern: RegExp) => pattern.test(asked);

    if (about(/\b(letter|write)\b.*\b(company|bank|lender|employer|agency|them|request|ask)\b|\brequest letter\b/)) return requestLetter(turn, asked);
    if (about(/\b(fingerprints?|seal(ed|s)?|witness(es)?|library|courier|borrowers)\b/)) return witness(turn, asked);
    if (about(/\b(quillbrook|wrenfield|lender|agency|company|its ai|the ai)\b.*\b(read|reads|real|invented|facts|know|hidden|work)\b|\bis the (lender|agency)\b/)) return deskOf(turn, asked);
    if (about(/\bmy own (case|form|application|details)\b/)) return { say: "Without an AI key I can't fill in a form from your words. Every question on it can be answered on the page." };
    if (about(/\b(un)?fair\b|\bwhat (can|does|is) (this|you|it)\b|\bhow does (this|it) work\b|\bhelp\b|^\s*(hello|hi|hey|thanks?)\b/)) return describe(turn, about(/\b(un)?fair\b/));
    if (about(/^\s*(yes|ok(ay)?|go( ahead)?|do it|send( it)?|ask (them|it|the (lender|agency|company)|quillbrook|wrenfield)|check it|show me)\b/)) return ask(turn);
    if (about(/\b(result|what happened|what does (this|that) mean|explain)\b/)) return explain(turn);

    if (about(/\b(dear|sincerely|regards)\b/) && turn.tool("letter_reader")) {
      const read = resultOf(turn, "letter_reader");
      return read ? { say: read.text } : { call: "letter_reader", with: { request: "Read the letter the visitor pasted." } };
    }
    const made = resultOf(turn, "test_picker");
    if (!made) return { call: "test_picker", with: { request: "Choose what to test for the visitor." } };
    return { say: made.text };
  },
};

/** The page sends the agents on an errand after the visitor pressed. Everyone it names is asked at once. */
function errand(turn: Turn): Step {
  const [, company = ""] = /they hold for (.+?),/.exec(turn.request) ?? [];
  const requests: Record<string, string> = {
    test_picker: "Choose what to test for the visitor.",
    letter_reader: "Read the letter the visitor pasted.",
    messenger: turn.request.replace(/^Errand: have messenger /, "Please "),
  };
  const calls = ["fernleigh_seals", "dockside_seals", "borrowers_table_seals", "messenger", "test_picker", "letter_reader"]
    .filter((name) => turn.request.includes(name) && !resultOf(turn, name))
    .map((name) => ({ call: name, with: { request: requests[name] ?? `Which fingerprints do you hold for ${company}, and since when?` } }));
  return calls.length ? { calls } : { say: "Done." };
}

/** Takes a letter to the company that wrote it. It never reads the letter. */
export const messenger: Rules = {
  has: "quillbrook_desk",
  next(turn) {
    const desk = `${/wrenfield/i.test(turn.request) ? "wrenfield" : "quillbrook"}_desk`;
    const [letter = "this one"] = /\b[A-Z]{2}-[0-9A-F]{8}\b/.exec(turn.request) ?? [];
    const answered = resultOf(turn, desk);
    if (!answered) return { call: desk, with: { request: `Here is letter ${letter} from your AI. Please answer for it and for eighty versions of it, with one proof.` } };
    return { say: answered.text };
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
    if (/^here is letter /i.test(turn.request)) return answerLetter(turn);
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

function answerLetter(turn: Turn): Step {
  const answered = resultOf(turn, "answer_letter");
  if (!answered) return { call: "answer_letter" };
  const { ok, reason: why, answers, provedInSeconds } = (answered.value ?? {}) as { ok?: boolean; reason?: string; answers?: number; provedInSeconds?: number };
  return { say: ok ? `Here are ${answers} answers and one proof for all of them. It took ${provedInSeconds} seconds.` : (why ?? "I could not answer just now.") };
}

const longDate = (at: string) => new Date(at).toLocaleDateString("en-GB", { dateStyle: "long", timeZone: "UTC" });

/** Speaks for a witness. */
export const keeper: Rules = {
  has: "website_list_seals",
  next(turn) {
    const list = resultOf(turn, "list_seals");
    if (!list) return { call: "list_seals" };
    const { witness, seals = [], note } = (list.value ?? {}) as {
      witness?: string;
      note?: string;
      seals?: { company: string; ai: string; fingerprint: string; lodgedAt: string }[];
    };
    if (!seals.length) return { say: "We hold no fingerprints yet." };
    const about = seals.filter(({ company }) => turn.request.includes(company));
    if (about.length) return { say: `We have held the fingerprint of ${listed(about.map(({ ai, lodgedAt }) => `${ai} since ${longDate(lodgedAt)}`))}.` };
    const held = seals.map(({ ai, lodgedAt }) => `${ai}, since ${longDate(lodgedAt)}`);
    return { say: `${witness} holds ${seals.length} fingerprints:\n${held.join("\n")}\n\n${note}` };
  },
};
