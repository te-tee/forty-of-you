import { MOST_WORRIES, SHORT } from "@forty/protocol";
import { resultOf, type Rules, type Turn } from "./model.ts";
import { readWorry } from "./worry.ts";

const list = (parts: string[]) =>
  parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;

/** What to say when a tool did not give a usable result: its own reason, if it has one. */
function reason(value: Record<string, unknown> | null | undefined, otherwise: string): string | null {
  if (!value) return otherwise;
  return value.ok === false ? String(value.reason) : null;
}

/** Turns a worry into facts to change. */
export const twinMaker: Rules = {
  has: "website_choose_worry",
  next(turn) {
    if (!resultOf(turn, "list_changeable_facts")) return { call: "list_changeable_facts" };
    const page = resultOf(turn, "read_page");
    if (!page) return { call: "read_page" };

    const letter = page.value?.letter as { facts: { id: string; value: string }[] } | null | undefined;
    if (!letter) return { say: "No letter is open yet. Pick one on the page first, and tell me again." };
    const dollars = (id: string) => Number(letter.facts.find((fact) => fact.id === id)?.value.replace(/\D/g, "") ?? 0);
    const { facts, wish, notOnTheForm } = readWorry(turn.request, { amount: dollars("amount"), price: dollars("price") });
    const missing = notOnTheForm.length ? `This lender's form does not ask about ${list(notOnTheForm)}, so its AI never read that.` : "";

    const chosen = resultOf(turn, "choose_worry");
    if (!chosen) {
      if (!facts.length && !Object.keys(wish).length) {
        return {
          say:
            missing ||
            "I could not tell which fact you mean. Try naming one, such as your age, your neighbourhood or your family, or another amount.",
        };
      }
      return { call: "choose_worry", with: { facts: facts.slice(0, MOST_WORRIES), ...wish } };
    }
    const problem = reason(chosen.value, "The versions could not be made.");
    if (problem) return { say: problem };
    const rows = (chosen.value!.firstRows as { lead: string; versions: string[] }[]).map(
      ({ lead, versions }) => `${lead}: ${versions.join("; ")}, and more.`,
    );
    const nameHint = notOnTheForm.some((name) => name === "a name" || name === "an accent")
      ? "People often guess origin from it, so origin comes first instead."
      : "";
    const left = facts.slice(MOST_WORRIES).map((fact) => SHORT[fact]);
    const later = left.length ? `Three facts at a time are easier to follow, so your ${list(left)} can come next.` : "";
    return { say: [missing, missing && nameHint, ...rows, later].filter(Boolean).join(" ") };
  },
};

/** Leads the visitor, and calls the others. */
export const guide: Rules = {
  has: "twin_maker",
  next(turn) {
    const asked = turn.request.toLowerCase();
    const about = (pattern: RegExp) => pattern.test(asked);

    if (about(/\b(letter|write)\b.*\b(company|bank|lender|them|request|ask)\b|\brequest letter\b/)) return requestLetter(turn, asked);
    if (about(/\b(fingerprints?|seal(ed|s)?|witness(es)?|library|courier|borrowers)\b/)) return witness(turn, asked);
    if (about(/\b(quillbrook|lender|its ai|the ai)\b.*\b(read|reads|real|invented|facts|know|hidden|work)\b|\bis the lender\b/)) return partner(turn, "quillbrook_desk", turn.request);
    if (about(/\b(un)?fair\b|\bwhat (can|does|is) (this|you|it)\b|\bhow does (this|it) work\b|\bhelp\b/)) return describe(turn, about(/\b(un)?fair\b/));
    if (about(/^\s*(yes|ok(ay)?|go( ahead)?|do it|send( it)?|ask (them|it|the lender|quillbrook)|check it|show me)\b/)) return ask(turn);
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

function witness(turn: Turn, asked: string) {
  const name = /courier/.test(asked) ? "dockside_seals" : /borrower/.test(asked) ? "borrowers_table_seals" : "fernleigh_seals";
  return partner(turn, name, "Which fingerprints do you hold for Quillbrook Home Loans, and since when?");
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
  const answered = resultOf(turn, "ask_lender");
  if (!answered) return { call: "ask_lender" };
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

/** Speaks for the lender. */
export const desk: Rules = {
  has: "website_read_lender_facts",
  next(turn) {
    const facts = resultOf(turn, "read_lender_facts");
    if (!facts) return { call: "read_lender_facts" };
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
