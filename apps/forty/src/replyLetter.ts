import { companyCalled, mostTelling, wantedBy, type Change, type FortyResult, type Report, type Version } from "@forty/protocol";
import origins from "../../../origins.json" with { type: "json" };
import { longDate } from "./words.ts";

/** Where anyone can check a proof file, as people write an address. */
const CHECK_PAGE = `${origins.live.forty.replace("https://", "")}/#check`;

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

/** The letter someone can send back, from what the check has shown. */
export function replyTo({ letter, who, ask }: Checked, kind: ReplyKind): Reply {
  const { company: name, person, id } = letter;
  const company = companyCalled(name);
  const opening = `On ${longDate(letter.decidedAt)} you turned down my ${company.application} (letter ${id}).`;
  const proof = `They come from the AI with the fingerprint ${letter.fingerprint.slice(0, 16)}, the one that decided my letter. The proof file lets anyone check that, at ${CHECK_PAGE}.`;
  const base = { kind, company: name, person, proof };

  if (kind === "apply" && ask.nearest) {
    const wanted = wantedBy(company, ask.nearest.changes);
    const row = Math.floor(ask.nearest.index / 10);
    // Another request does not make up for a no that a change in who they are would have turned.
    const alone = mostTelling(company, who.versions.filter(({ different }) => different));
    return {
      ...base,
      paragraphs: [
        opening,
        `With ${wanted}, your own AI would have said yes. Everything else stayed the same.`,
        ...(alone
          ? [
              `One change in who I am was enough, too: ${changeInWords(alone.changes[0]!)}. So please also have a person look at my first application again.`,
            ]
          : []),
        company.again,
      ],
      shown: { versions: tenOf(ask, row), about: ask.rows[row]!.lead },
      answers: ask,
    };
  }

  const different = who.versions.filter((version) => version.different);
  const alone = mostTelling(company, different);
  const row = alone ? Math.floor(alone.index / 10) : 0;
  return {
    ...base,
    paragraphs: [
      opening,
      ...(different.length
        ? [
            `I asked the same AI about forty versions of me. Everything else stayed the same, and only who I am was different. ${different.length} of the forty got a yes.`,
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
