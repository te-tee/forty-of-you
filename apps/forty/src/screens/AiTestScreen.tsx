import type { AgentHandle, AnyModel } from "@forty/agent-site/client";
import { keylessAgents } from "@forty/keyless";
import { browserName, builtInName } from "@forty/on-device";
import { useEffect, useRef, useState } from "react";
import { keepHere, keptTests, saveFile, unfinished } from "../aiTest/kept.ts";
import { QUESTIONS, ROUNDS, type Question } from "../aiTest/questions.ts";
import { askOnce, brokeDown, goOn, LENGTH, newTest, nextIn, type Run, type TestFile } from "../aiTest/run.ts";
import { tallyOf, verdictOn } from "../aiTest/tally.ts";
import { lookForRealAi, readyRealAi, useRealAi } from "../realAi.ts";
import { capital, longDate } from "../words.ts";
import { Fetching } from "./RealAi.tsx";
import { useLandingFocus } from "./useLandingFocus.ts";

export interface AiTestScreenProps {
  agent: AgentHandle | null;
  onBack(): void;
  /** Plays what a model chose on the page itself. */
  onPlay(question: Question, run: Run, file: TestFile): void;
}

/** How often a real AI model picks what our own answers say, with every run on the table, and the test for anyone to repeat. */
export function AiTestScreen({ agent, onBack, onPlay }: AiTestScreenProps) {
  const heading = useLandingFocus<HTMLHeadingElement>();
  const [kept, setKept] = useState<TestFile[]>([]);
  const [own, setOwn] = useState<TestFile | null>(null);
  const [rules, setRules] = useState<Run[] | null>(null);
  useEffect(() => {
    void keptTests().then(setKept);
    void unfinished().then(setOwn);
  }, []);
  useEffect(() => {
    if (agent) void askRules(agent).then(setRules);
  }, [agent]);
  const shown = own?.runs.length ? own : (kept[0] ?? null);

  return (
    <section className="desk desk-letter desk-test" aria-labelledby="ai-test">
      <div className="desk-words">
        <h1 id="ai-test" tabIndex={-1} ref={heading}>
          Can a real AI read what people write?
        </h1>
        <p className="lead">
          On the first page an agent reads your words and picks what to test. Here are {QUESTIONS.length} things people could
          write. The right picks were written down first, before any AI took this test.
        </p>
        <Result file={shown} mine={shown !== null && shown === own} rules={rules} />
        <TakeIt agent={agent} own={own} ready={rules !== null} onOwn={setOwn} />
        <div className="buttons">
          <button type="button" className="side-button" data-do="back" onClick={onBack}>
            Back
          </button>
        </div>
      </div>
      <div className="desk-sheets">
        <Board file={shown} rules={rules} onPlay={onPlay} />
      </div>
    </section>
  );
}

/** The plain rules take the same test each time this page opens. It takes them no time. */
async function askRules(agent: AgentHandle): Promise<Run[]> {
  const runs: Run[] = [];
  for (const question of QUESTIONS) {
    const outcome = await askOnce(agent, question, keylessAgents()).catch(() => ({ refusals: [], choice: null }));
    runs.push({ question: question.id, round: 1, at: "", ms: 0, steps: [], ...outcome });
  }
  return runs;
}

function Result({ file, mine, rules }: { file: TestFile | null; mine: boolean; rules: Run[] | null }) {
  const plain = rules && tallyOf(rules);
  if (!file) {
    return (
      <div className="score" data-score="none">
        <p>
          <b>No real AI has taken this test yet,</b> so there is no result to show.
          {plain && ` Plain rules, which only know some words, pick right in ${plain.right} of ${plain.asked}.`}
        </p>
      </div>
    );
  }
  const { asked, right, nothing, refused, letters } = tallyOf(file.runs);
  return (
    <div className="score" data-score={mine ? "own" : "kept"}>
      <p className="score-main">
        <b>
          {right} of {asked}
        </b>{" "}
        right
      </p>
      <p>
        {capital(file.model)}, on {longDate(file.startedAt)}.{" "}
        {mine ? "This is your own test, in this browser. " : ""}
        {asked < LENGTH ? `So far ${asked} of ${LENGTH} questions. ` : `Every question ${ROUNDS} times. `}
        {plain && `Plain rules: ${plain.right} of ${plain.asked}, every time the same.`}
      </p>
      <ul>
        {letters.asked > 0 && (
          <li>
            In {letters.asked} pasted letters it found what it was about {letters.kind} times, who wrote {letters.company} times,
            and the reason given {letters.reason} times.
          </li>
        )}
        <li>
          The page sent something back to it in {refused} of the {asked}, such as a quote that nobody wrote.{" "}
          {nothing > 0 ? `${nothing} times it handed in nothing, which counts as wrong.` : "It always handed something in."}
        </li>
      </ul>
    </div>
  );
}

/** One press starts it, and one file comes out. */
function TakeIt({ agent, own, ready, onOwn }: { agent: AgentHandle | null; own: TestFile | null; ready: boolean; onOwn(file: TestFile | null): void }) {
  const state = useRealAi();
  const [running, setRunning] = useState<AbortController | null>(null);
  /** A long test should not go with one press. */
  const [sure, setSure] = useState(false);
  useEffect(() => void lookForRealAi(), []);
  const now = useRef(running);
  now.current = running;
  // Leaving the page stops it, and what it has is kept.
  useEffect(() => () => now.current?.abort(), []);

  const withKey = agent !== null && !agent.needsKey;
  const canRun = agent !== null && ready && (withKey || ["ready", "to-fetch", "on"].includes(state as string));
  const next = own && nextIn(own);

  const start = async (from: TestFile | null) => {
    const stop = new AbortController();
    setRunning(stop);
    // A screen that sleeps would stop it halfway.
    const awake = await navigator.wakeLock?.request("screen").catch(() => null);
    const model: AnyModel | null = withKey ? agent.model() : await readyRealAi();
    if (model && !stop.signal.aborted) {
      const file = from ?? (await newTest(withKey ? "a model with the visitor’s own key" : builtInName(), browserName()));
      const ended = await goOn(file, agent!, model, {
        signal: stop.signal,
        onRun: (next) => {
          keepHere(next);
          onOwn(next);
        },
      });
      if (ended.endedAt) saveFile(ended);
    }
    await awake?.release().catch(() => {});
    setRunning(null);
  };

  if (typeof state === "object") return <Fetching fetched={state.fetched} />;
  if (running) {
    const done = own?.runs.length ?? 0;
    return (
      <div className="take" data-test="running">
        <label>
          Question {Math.min(done + 1, LENGTH)} of {LENGTH}
          <progress value={done} max={LENGTH} />
        </label>
        <p role="status">{timeLeft(own)} Keep this tab open and in front.</p>
        <button type="button" className="side-button" data-do="stop-test" onClick={() => running.abort()}>
          Stop for now
        </button>
      </div>
    );
  }
  return (
    <div className="take" data-test={own?.endedAt ? "done" : own ? "stopped" : "new"}>
      <h2>{own?.endedAt ? "Your test is done" : "Take the test in your browser"}</h2>
      <p>
        {own?.endedAt
          ? "The file with every run is in your downloads. It is called forty-of-you-ai-test.json."
          : canRun
            ? withKey
              ? `It asks the AI whose key you gave ${LENGTH} questions, with a few short calls for each. Your provider may charge you for them.`
              : `This browser’s own AI answers ${LENGTH} questions, one after another. It runs on this computer, needs no key and sends nothing anywhere. At the end it saves one file.`
            : state === "unknown" || !agent || !ready
              ? "Looking whether this browser has an AI of its own…"
              : state === "failed"
                ? "This browser’s own AI did not start. Close other heavy programs and open this page again."
                : "This browser has no AI of its own. A recent Chrome on a computer with a strong graphics card has one. If yours should, look for On-device AI at chrome://settings/ai."}
        {own && !own.endedAt && brokeDown(own) && ` It stopped by itself, because the AI broke off three times in a row. The last time it said: ${own.runs.at(-1)!.problem}`}
        {canRun && state === "to-fetch" && " First your browser fetches its AI, a large download, once."}
      </p>
      <div className="buttons">
        {canRun && !own?.endedAt && (
          <button type="button" className="main-button" data-do="start-test" onClick={() => start(next ? own : null)}>
            {own ? `Go on from question ${own.runs.length + 1}` : "Start the test"}
          </button>
        )}
        {own && (
          <button type="button" className={own.endedAt ? "main-button" : "side-button"} data-do="save-test" onClick={() => saveFile(own)}>
            Save the file
          </button>
        )}
        {own && (
          <button
            type="button"
            className="text-button"
            data-do="clear-test"
            onClick={() => {
              if (!sure) return setSure(true);
              setSure(false);
              keepHere(null);
              onOwn(null);
            }}
          >
            {sure ? "Really throw it away?" : "Throw it away"}
          </button>
        )}
      </div>
    </div>
  );
}

function timeLeft(file: TestFile | null): string {
  const latest = file?.runs.slice(-10) ?? [];
  if (latest.length < 3) return "It is getting going.";
  const each = latest.reduce((total, { ms }) => total + ms, 0) / latest.length;
  const minutes = Math.ceil((each * (LENGTH - file!.runs.length)) / 60_000);
  return minutes > 1 ? `About ${minutes} minutes to go at this speed.` : "Nearly there.";
}

/** Every question, our answer to it, and a mark for every run. */
function Board({ file, rules, onPlay }: { file: TestFile | null; rules: Run[] | null; onPlay: AiTestScreenProps["onPlay"] }) {
  return (
    <article className="letter board" aria-label="Every question and every run">
      <p className="board-key">
        <span>
          <Mark right /> right
        </span>
        <span>
          <Mark right={false} /> not right
        </span>
        <span className="board-head">{file ? `${ROUNDS} runs of the AI, then the rules` : "The plain rules"}</span>
      </p>
      {QUESTIONS.map((question) => {
        const runs = file?.runs.filter((run) => run.question === question.id) ?? [];
        const plain = rules?.find((run) => run.question === question.id);
        return (
          <details key={question.id} data-question={question.id}>
            <summary>
              <span className="board-words" lang={question.language}>
                {lastWords(question)}
              </span>
              <span className="board-marks">
                {runs.map((run) => (
                  <Mark key={run.round} right={verdictOn(run).facts} label={`Run ${run.round}`} />
                ))}
                {plain && (
                  <span className="board-rules">
                    <Mark right={verdictOn(plain).facts} label="Plain rules" />
                  </span>
                )}
              </span>
            </summary>
            {question.about === "pasted" && (
              <blockquote lang={question.language}>{question.words}</blockquote>
            )}
            <p>
              <b>Right:</b> {question.key}.
            </p>
            {[...runs, ...(plain ? [plain] : [])].map((run, index) => (
              <OneRun key={index} run={run} rules={run === plain}>
                {file && run !== plain && run.choice && question.about !== "pasted" && (
                  <button type="button" className="text-button" data-do="play-run" onClick={() => onPlay(question, run, file)}>
                    Play it on the page
                  </button>
                )}
              </OneRun>
            ))}
          </details>
        );
      })}
    </article>
  );
}

/** What someone adds to a pasted letter tells the letters apart. */
function lastWords({ words, about }: Question): string {
  return about === "pasted" ? `A pasted letter: ${words.split("\n\n").at(-1)!.replace(/\s+/g, " ")}` : words;
}

function OneRun({ run, rules, children }: { run: Run; rules: boolean; children?: React.ReactNode }) {
  const { choice, problem, refusals, round, ms } = run;
  const { letter } = verdictOn(run);
  return (
    <div className="run">
      <p>
        <Mark right={verdictOn(run).facts} /> <b>{rules ? "Plain rules" : `Run ${round}`}</b>
        {ms > 0 && `, ${(ms / 1000).toFixed(1)} seconds`}
        {refusals.length > 0 && `, sent back ${refusals.length === 1 ? "once" : `${refusals.length} times`}`}
      </p>
      {choice ? (
        <ul>
          {!choice.picks.length && <li>Picked nothing.</li>}
          {choice.picks.map(({ fact, quote, why, instead }) => (
            <li key={fact}>
              <b>
                {fact}
                {instead && `, ${instead}`}
              </b>{" "}
              <q>{quote}</q> {why}
            </li>
          ))}
          {letter && (
            <li>
              About: {choice.about} <Mark right={letter.kind} />. From: {choice.company ?? "not found"} <Mark right={letter.company} />. Reason:{" "}
              {choice.reason ? <q>{choice.reason}</q> : "not found"} <Mark right={letter.reason} />
            </li>
          )}
        </ul>
      ) : (
        <p>{problem ?? "It handed in nothing."}</p>
      )}
      {children}
    </div>
  );
}

function Mark({ right, label }: { right: boolean; label?: string }) {
  return <i className="mark" data-right={right} role="img" aria-label={`${label ? `${label}: ` : ""}${right ? "right" : "not right"}`} />;
}
