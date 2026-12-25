import type { Crossing } from "@forty/protocol";
import { useEffect, useRef } from "react";
import { ABOUT } from "../about.ts";
import type { Rehearsal } from "../check/company.ts";
import { send, type Journey } from "../journey.ts";
import { saveProof } from "../proofCheck.ts";
import { longDate, shortName } from "../words.ts";
import { AgentsInFull } from "./Agents.tsx";
import { ChecksInFull } from "./Checks.tsx";
import { Halves, type HalvesState } from "./Halves.tsx";

const CHEATS: { id: Rehearsal; name: string; caught: string; halves: HalvesState }[] = [
  { id: "kinder-ai", name: "Used a kinder AI", caught: "No. Another AI answered, so the halves don’t fit.", halves: "other" },
  { id: "turned-answer", name: "Turned one answer around", caught: "No. One answer does not match its proof.", halves: "apart" },
  { id: "other-people", name: "Answered about others", caught: "No. The proof is about somebody else’s form.", halves: "apart" },
  { id: "refuse", name: "Refused to answer", caught: "They sent nothing, so there is nothing to compare.", halves: "one" },
];

export interface ProofPanelProps {
  journey: Journey;
  onClose(): void;
}

/** How anyone can know that the same AI answered, and a way to watch the check catch a cheat. */
export function ProofPanel({ journey, onClose }: ProofPanelProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current!.showModal();
  }, []);

  const { letter } = journey;
  const company = shortName(letter?.company ?? "The company");
  const { halves, verdict, good } = readVerdict(journey);
  const report = journey.at === "result" ? journey.report : null;
  const rehearsed = journey.at === "asking" || journey.at === "result" ? journey.rehearsed : undefined;
  const asked = rehearsed !== undefined;

  return (
    <dialog
      className="panel"
      ref={dialog}
      aria-labelledby="proof-title"
      onClose={onClose}
      onClick={(event) => event.target === dialog.current && dialog.current.close()}
    >
      <div className="panel-inside">
        <button type="button" className="panel-close" onClick={() => dialog.current!.close()}>
          Close
        </button>
        <figure>
          <Halves fingerprint={letter?.fingerprint ?? "00"} state={halves} />
          <figcaption>
            <span>Kept by three other sites since before your letter</span>
            <span>{halves === "one" ? "Comes with the answers" : "Came with the answers"}</span>
          </figcaption>
        </figure>
        <div className="panel-words">
          <h2 id="proof-title" tabIndex={-1} autoFocus>
            Is it the same AI?
          </h2>
          <p className="verdict" role="status" data-good={good}>
            {verdict}
          </p>
          <p>
            {company}’s AI leaves a pattern, like a fingerprint. Three other sites keep it. If {company} answered with
            another AI, the pattern would change, and the two halves would not fit.
          </p>

          {asked && (
            <div className="cheats">
              <h3>What if {company} cheated?</h3>
              <p>Ask it to. The check runs again in your own browser.</p>
              <div role="group" aria-label={`What ${company} does`}>
                <button type="button" data-do="ask-again" aria-pressed={rehearsed === null} onClick={() => send()}>
                  Stayed honest
                </button>
                {CHEATS.map(({ id, name }) => (
                  <button key={id} type="button" data-do={`rehearse-${id}`} aria-pressed={rehearsed === id} onClick={() => send(id)}>
                    {name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {report?.outcome === "checked" && (
            <div className="for-others">
              <h3>Can somebody else check it?</h3>
              <p>Yes. One small file holds the letter, all the answers and their proof.</p>
              <div className="buttons">
                <button type="button" className="side-button" data-do="save-proof" onClick={() => saveProof(report.proofFile, report.letter.id)}>
                  Save the proof file
                </button>
                <a className="side-button" href="#check" data-do="check" onClick={() => dialog.current!.close()}>
                  Check a proof file
                </a>
              </div>
            </div>
          )}

          <ul className="promises">
            <li>
              <b>It is about this letter</b>
              <p>The proof fits only the form behind this letter, and the versions your own browser made.</p>
            </li>
            <li>
              <b>One team runs all six sites here</b>
              <p>
                So in this demo you trust us for the three that keep the fingerprint. For a real company they have to belong to
                others.
                {ABOUT.outside.map(({ name, page, since }) => (
                  <span key={page}>
                    {" "}
                    <a href={page} target="_blank" rel="noreferrer">
                      {name}
                    </a>{" "}
                    has kept a copy since {longDate(since)}.
                  </span>
                ))}
              </p>
            </li>
            <li>
              <b>The AI stays secret</b>
              <p>You see what it answers. Nobody sees how it works, not even this site.</p>
            </li>
            <li>
              <b>It does not judge</b>
              <p>It shows what this AI would have answered, not whether its rules are good ones.</p>
            </li>
          </ul>

          {(report || journey.at === "asking") && (
            <details>
              <summary>The five checks</summary>
              <ChecksInFull steps={journey.at === "asking" ? journey.steps : report!.steps} />
            </details>
          )}
          {journey.at === "result" && journey.said.length > 0 && (
            <details>
              <summary>What the agents said</summary>
              <AgentsInFull said={journey.said} />
              <p>
                Our agents brought your letter to {company}’s, and asked the three others. The letter, the answers and the
                proof travel beside their words, where no AI model reads them. The agents carry, and your browser checks.
              </p>
            </details>
          )}
          {report?.outcome === "checked" && (
            <details>
              <summary>What passed between the sites</summary>
              <ul className="crossings">
                {report.crossings.map(({ from, to, what, bytes }: Crossing) => (
                  <li key={from + to}>
                    <b>
                      {from} to {to}
                    </b>
                    <p>
                      {what}, {(bytes / 1000).toFixed(1)} KB
                    </p>
                  </li>
                ))}
              </ul>
              <p>
                {company} made the proof in {(report.proveMs / 1000).toFixed(1)} seconds. Your browser checked it in{" "}
                {(report.checkMs / 1000).toFixed(2)} seconds.
              </p>
            </details>
          )}
        </div>
      </div>
    </dialog>
  );
}

function readVerdict(journey: Journey): { halves: HalvesState; verdict: string; good?: boolean } {
  if (journey.at === "asking") return { halves: "one", verdict: "Checking the other half…" };
  if (journey.at !== "result") return { halves: "one", verdict: "The other half comes with the answers." };
  const { report, rehearsed } = journey;
  if (report.outcome === "checked") return { halves: "fits", verdict: "Yes. The two halves fit.", good: true };
  const cheat = CHEATS.find(({ id }) => id === rehearsed);
  if (cheat && report.outcome !== "unreachable") return { halves: cheat.halves, verdict: cheat.caught, good: false };
  if (report.outcome === "caught") {
    const found = report.steps.find(({ state }) => state === "failed")?.detail;
    return { halves: "apart", verdict: `No. ${found ?? "One check did not pass."}`, good: false };
  }
  return { halves: "one", verdict: report.headline, good: false };
}
