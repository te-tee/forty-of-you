import type { Version } from "@forty/protocol";
import { Figure, Frieze, Weave } from "@forty/ui";
import { replyText, replyTo, type Checked, type ReplyKind } from "../replyLetter.ts";
import { capital, shortName, shortTitle } from "../words.ts";
import { CopyButton } from "./CopyButton.tsx";
import { saveProof } from "../proofCheck.ts";
import { Shelf } from "./Shelf.tsx";
import { useLandingFocus } from "./useLandingFocus.ts";

const LEADS: Record<ReplyKind, string> = {
  apply: "This letter asks for the smallest change their own AI would have said yes to.",
  "look-again": "This letter asks for a person to look again, and for the reasons in writing.",
};

/** The visitor's letter back to the company, with the forty answers. The visitor sends it. */
export function ReplyScreen({ report, kind, onBack }: { report: Checked; kind: ReplyKind; onBack(): void }) {
  const heading = useLandingFocus<HTMLHeadingElement>();
  const reply = replyTo(report, kind);
  const { company, person, paragraphs, shown, answers, proof } = reply;
  return (
    <section className="desk desk-letter" aria-labelledby="reply">
      <div className="desk-words">
        <h1 id="reply" tabIndex={-1} ref={heading}>
          Your turn to write
        </h1>
        <p className="lead">
          {LEADS[kind]} You send it yourself. Add the proof file, and {shortName(company)} or anyone else can check the
          answers.
        </p>
        <div className="buttons">
          <CopyButton text={replyText(reply)} />
          <button
            type="button"
            className="side-button"
            data-do="save-proof"
            onClick={() => saveProof(report.proofFile, report.letter.id)}
          >
            Save the proof file
          </button>
          <button type="button" className="side-button" onClick={() => print()}>
            Print it
          </button>
          <button type="button" className="side-button" data-do="back" onClick={onBack}>
            Back to the forty
          </button>
        </div>
        <p className="stays-here">
          The proof file holds the form behind your letter. {shortName(company)} has that already. Think before you give it
          to anyone else.
        </p>
      </div>
      <div className="desk-sheets">
        <article className="letter letter-reply" aria-label={`Your letter to ${company}`}>
          <p>Dear {company},</p>
          {paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          <p>{person}</p>
          <Strip versions={shown.versions} about={shown.about} />
          <div className="letter-proof">
            <Weave fingerprint={report.letter.fingerprint} colour="#0f6a53" thread="#a9dcc6" />
            <p>Forty answers go with this letter. {proof}</p>
          </div>
          <div className="only-on-paper">
            {answers.rows.map(({ id, lead }, row) => (
              <p key={id}>
                <b>{lead}</b>{" "}
                {answers.versions
                  .slice(row * 10, row * 10 + 10)
                  .map(({ title, answer }) => `${title}: ${answer}`)
                  .join(" · ")}
              </p>
            ))}
          </div>
        </article>
      </div>
      <Frieze cheering={kind === "apply"} fingerprint={report.letter.fingerprint} />
      <Shelf />
    </section>
  );
}

/** Ten of the answers, drawn small. The first one that changed says what it was. */
function Strip({ versions, about }: { versions: Version[]; about: string }) {
  const yes = versions.filter(({ answer }) => answer === "yes").length;
  const key = versions.findIndex(({ different }) => different);
  return (
    <figure className="strip" aria-label={`${about}: ${yes} of these ten would have been a yes.`} role="img">
      {versions.map(({ title, answer }, index) => (
        <span key={index}>
          <Figure yes={answer === "yes"} />
          <small>{index === 0 || index === key || index === 9 ? capital(shortTitle(title)) : ""}</small>
        </span>
      ))}
    </figure>
  );
}
