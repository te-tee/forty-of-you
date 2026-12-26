import type { ProofFileReport, ProvedVersion } from "@forty/protocol";
import { Figure } from "@forty/ui";
import { useEffect, useId, useRef, useState } from "react";
import { checkFile, exampleFile, getReady, withOneAnswerTurned } from "../proofCheck.ts";
import { longDate } from "../words.ts";
import { ChecksInFull } from "./Checks.tsx";
import { useLandingFocus } from "./useLandingFocus.ts";

type Checked = { text: string; report: ProofFileReport; turned: boolean };

/** For whoever gets a letter with a proof file: checks every answer in it, without asking the company anything. */
export function CheckScreen({ onBack }: { onBack(): void }) {
  const heading = useLandingFocus<HTMLHeadingElement>();
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState<Checked | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const result = useRef<HTMLDivElement>(null);
  useEffect(() => void getReady(), []);

  const check = async (reading: Promise<string>, turned = false) => {
    setBusy(true);
    setProblem(null);
    try {
      const text = await reading;
      setChecked({ text, report: await checkFile(text), turned });
    } catch {
      setProblem("This file could not be opened. Try it again, or another one.");
    }
    setBusy(false);
    // On a phone the result stands below the buttons.
    requestAnimationFrame(() => result.current?.scrollIntoView({ block: "nearest" }));
  };
  const take = (files: FileList | null) => {
    if (files?.[0]) void check(files[0].text());
  };
  const turn = () => {
    const at = checked!.report.outcome === "holds" ? checked!.report.versions.findIndex(({ answer }) => answer === "yes") : 0;
    void check(Promise.resolve(withOneAnswerTurned(checked!.text, Math.max(at, 0))), true);
  };

  return (
    <section
      className="desk desk-letter desk-check"
      aria-labelledby="check"
      data-over={over}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        take(event.dataTransfer.files);
      }}
    >
      <div className="desk-words">
        <h1 id="check" tabIndex={-1} ref={heading}>
          Check the answers yourself
        </h1>
        <p className="lead">
          Did someone send you a letter with a proof file? This page checks every answer in it. You need not trust them, or
          the company, or ask it anything.
        </p>
        <div className="buttons">
          <FileButton busy={busy} onTake={take} />
          <button type="button" className="side-button" data-do="example" disabled={busy} onClick={() => check(exampleFile())}>
            Try it with Kenya’s
          </button>
          <button type="button" className="side-button" data-do="back" onClick={onBack}>
            Back
          </button>
        </div>
        <p className="stays-here">The file stays in your browser. Only the fingerprints come from the three other sites.</p>
      </div>
      <div className="desk-sheets" ref={result} aria-live="polite" aria-busy={busy}>
        {problem ? <Sheet title="Nothing was checked." words={problem} /> : checked ? <Result {...checked} /> : <Waiting />}
      </div>
      {checked?.report.outcome === "holds" && (
        <div className="turn-one">
          <h2>Would it notice a lie?</h2>
          <p>Turn one of the eighty answers around, and check the same file again.</p>
          <button type="button" className="side-button" data-do="turn-one" disabled={busy} onClick={turn}>
            Turn one answer around
          </button>
        </div>
      )}
    </section>
  );
}

function FileButton({ busy, onTake }: { busy: boolean; onTake(files: FileList | null): void }) {
  const id = useId();
  return (
    <span className="file-button">
      <input
        id={id}
        type="file"
        accept=".json,application/json"
        disabled={busy}
        onChange={({ target }) => {
          onTake(target.files);
          // The same file can be chosen again.
          target.value = "";
        }}
      />
      <label htmlFor={id} className="main-button">
        {busy ? "Checking…" : "Choose a proof file"}
      </label>
    </span>
  );
}

const Waiting = () => (
  <article className="letter check-sheet">
    <h2>Eighty answers, one proof</h2>
    <p>Here you will see whose letter it is, and what each of the eighty versions got. You can drop the file on this page, too.</p>
    <div className="check-people" aria-hidden="true">
      {Array.from({ length: 80 }, (_, index) => (
        <Figure key={index} yes={false} />
      ))}
    </div>
  </article>
);

function Sheet({ title, words }: { title: string; words: string }) {
  return (
    <article className="letter check-sheet">
      <h2>{title}</h2>
      <p>{words}</p>
    </article>
  );
}

function Result({ report, turned }: Checked) {
  if (report.outcome === "unreadable") {
    return <Sheet title="This is not a proof file." words="Or it is damaged, or about a company that has not joined. Nothing was checked." />;
  }
  if (report.outcome === "unreachable") {
    return <Sheet title="Nothing was checked." words="Too few of the sites that hold the fingerprints answered. This says nothing about the file. Try again in a moment." />;
  }
  const { letter, steps } = report;
  return (
    <article className="letter check-sheet" data-outcome={report.outcome}>
      <h2>{report.outcome === "holds" ? "Every answer is real." : turned ? "It noticed." : "This does not hold."}</h2>
      <p>
        {report.outcome === "holds"
          ? `${letter.company} wrote to ${letter.person} on ${longDate(letter.decidedAt)}, and the answer was ${letter.answer}. The same AI gave every answer below.`
          : turned
            ? "One answer was turned around, so the proof does not fit any more. That is why none of the answers show."
            : "One of the checks failed, so none of the answers show."}
      </p>
      {report.outcome === "holds" && <Versions versions={report.versions} yours={letter.answer} person={letter.person} />}
      <details open={report.outcome !== "holds"}>
        <summary>The five checks</summary>
        <ChecksInFull steps={steps} />
      </details>
    </article>
  );
}

const inWords = ({ changes }: ProvedVersion) => changes.map(({ label, from, to }) => `${label}: ${to} instead of ${from}`).join(", ");

function Versions({ versions, yours, person }: { versions: ProvedVersion[]; yours: string; person: string }) {
  const changed = versions.filter(({ answer }) => answer !== yours);
  const alone = changed.filter(({ changes }) => changes.length === 1);
  return (
    <>
      <div className="check-people" role="img" aria-label={`${changed.length} of the eighty versions got another answer.`}>
        {versions.map((version, index) => (
          <Figure key={index} yes={version.answer === "yes"} />
        ))}
      </div>
      <p>
        <b>{changed.length} of the 80 versions got another answer</b>
        {alone.length > 0 && `, ${alone.length} of them with one single change`}.
      </p>
      {alone.length > 0 && (
        <ul className="check-alone">
          {alone.slice(0, 4).map((version) => (
            <li key={inWords(version)}>
              {inWords(version)}, <b>{version.answer}</b>
            </li>
          ))}
        </ul>
      )}
      <details>
        <summary>All eighty</summary>
        <ol className="check-all">
          {versions.map((version, index) => (
            <li key={index}>
              {inWords(version) || `The same as ${person}`}, <b>{version.answer}</b>
            </li>
          ))}
        </ol>
      </details>
    </>
  );
}
