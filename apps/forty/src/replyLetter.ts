import { inWords, mostTelling, type Change, type FortyResult, type Report, type Version } from "@forty/protocol";
import { longDate } from "./words.ts";

export type Checked = Extract<Report, { outcome: "checked" }>;

/**
 * What a letter back can ask for:
 *
 * - `apply`: the smallest change that would have been a yes
 * - `look-again`: a person who looks at it again, and the reasons
 */
export type ReplyKind = "apply" | "look-again";

export interface Reply {
  kind: ReplyKind;
  company: string;
  person: string;
  /** What the letter says, in paragraphs. */
  paragraphs: string[];
  /** The ten answers drawn on the letter, and what they are about. */
  shown: { versions: Version[]; about: string };
  /** The forty that go with it. */
  answers: FortyResult;
  proof: string;
}

const ASK_FOR: Record<string, (to: string) => string> = {
  amount: (to) => `a loan of ${to}`,
  price: (to) => `a home for ${to}`,
  years: (to) => `${to} to pay it back`,
  fixedRate: (to) => (to === "Fixed" ? "a fixed rate" : "a rate that can change"),
  insured: (to) => (to === "Yes" ? "mortgage insurance" : "no mortgage insurance"),
  cosigner: (to) => (to === "Yes" ? "someone who signs with me" : "only my own signature"),
};

/** The changes of a version, as something one can ask for. */
export const askFor = (changes: Change[]) => inWords(changes.map(({ fact, to }) => ASK_FOR[fact]?.(to) ?? `${fact}: ${to}`));

/** The letter someone can send back, from what the check has shown. */
export function replyTo({ letter, who, ask }: Checked, kind: ReplyKind): Reply {
  const { company, person, facts, id } = letter;
  const amount = facts.find((fact) => fact.id === "amount")!.value;
  const opening = `On ${longDate(letter.decidedAt)} you turned down my application for ${amount} (letter ${id}).`;
  const proof = `They come from the AI with the fingerprint ${letter.fingerprint.slice(0, 16)}, the one that decided my letter. Anyone can check that.`;
  const base = { kind, company, person, proof };

  if (kind === "apply" && ask.nearest) {
    const wanted = askFor(ask.nearest.changes);
    const row = Math.floor(ask.nearest.index / 10);
    return {
      ...base,
      paragraphs: [opening, `Your own AI would have said yes to ${wanted}, with everything else the same.`, "I would like to apply again with that change."],
      shown: { versions: tenOf(ask, row), about: ask.rows[row]!.lead },
      answers: ask,
    };
  }

  const different = who.versions.filter((version) => version.different);
  const alone = mostTelling(different);
  const row = alone ? Math.floor(alone.index / 10) : 0;
  return {
    ...base,
    paragraphs: [
      opening,
      ...(different.length
        ? [
            `I asked the same AI about forty versions of me. My loan and my money stayed the same, and only who I am was different. ${different.length} of the forty got a yes.`,
            ...(alone ? [`One change was enough: ${changeInWords(alone.changes[0]!)}.`] : []),
          ]
        : []),
      "Please have a person look at my application again, and tell me the main reasons for the answer in writing.",
    ],
    shown: { versions: tenOf(who, row), about: who.rows[row]!.lead },
    answers: who,
  };
}

const changeInWords = ({ label, from, to }: Change) => `${label.toLowerCase()}, ${to} instead of ${from}`;
const tenOf = ({ versions }: FortyResult, row: number) => versions.slice(row * 10, row * 10 + 10);

/** The letter as plain text, with all forty answers, to paste into a mail. */
export function replyText({ company, person, paragraphs, answers, proof }: Reply): string {
  const rows = answers.rows.map(({ lead }, row) =>
    [`${lead}:`, ...tenOf(answers, row).map(({ title, answer }) => `- ${title}: ${answer}`)].join("\n"),
  );
  return [`Dear ${company},`, ...paragraphs, "Kind regards,", person, "", `The forty answers. ${proof}`, ...rows].join("\n\n");
}
