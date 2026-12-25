import type { SetId } from "@forty/protocol";
import { isStill, type LetterPrint, type Moment } from "@forty/ui";
import { useEffect, useMemo, useRef, useState } from "react";
import { currentJourney, openAgain, openLetter, prepare, send, type Journey } from "../journey.ts";
import type { ReplyKind } from "../replyLetter.ts";
import { roundsOf } from "../about.ts";
import { nextSample, SAMPLES } from "../applications.ts";
import { capital, shortName } from "../words.ts";
import { Agents } from "./Agents.tsx";
import { Checks } from "./Checks.tsx";
import { Envelope } from "./Envelope.tsx";
import { FortyStand } from "./FortyStand.tsx";
import { lastPrint } from "./print.ts";
import { useLandingFocus } from "./useLandingFocus.ts";

export interface RoomProps {
  journey: Extract<Journey, { at: "asking" | "result" }>;
  /** True while another screen lies over this one. The room stays as it was. */
  away: boolean;
  onReply(kind: ReplyKind): void;
  onRequest(): void;
  onProof(): void;
}

/** A fast refusal must not come after the letter was cut, so the packet waits this long for one. */
const REFUSAL_COMES_WITHIN = 2_600;
/** The answers turn over first, and the words come after. */
const WORDS_AFTER = 1_200;

const ROUNDS: SetId[] = ["who", "ask"];

/** The dark room: the letter folds, opens into forty, and each one gets an answer. */
export function Room({ journey, away, onReply, onRequest, onProof }: RoomProps) {
  const { letter, again } = journey;
  const report = journey.at === "result" ? journey.report : null;
  const checked = report?.outcome === "checked" ? report : null;
  const [print] = useState<LetterPrint>(lastPrint);
  const [moment, setMoment] = useState<Moment | null>(null);
  const [goesOn, setGoesOn] = useState(again);
  const [told, setTold] = useState(false);
  const [set, setSet] = useState<SetId>(() => firstRound(journey));

  useEffect(() => {
    const timer = setTimeout(() => setGoesOn(true), REFUSAL_COMES_WITHIN);
    return () => clearTimeout(timer);
  }, []);
  const ready = moment === "ready" && report !== null;
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => setTold(true), isStill() ? 0 : WORDS_AFTER);
    return () => clearTimeout(timer);
  }, [ready]);

  const result = checked?.[set] ?? null;
  const answers = useMemo(() => result?.versions.map(({ answer }) => answer === "yes") ?? null, [result]);
  const returned = report?.outcome === "refused" || report?.outcome === "unreachable";
  const done = report !== null && (told || returned);
  const landing = useLandingFocus<HTMLElement>(away, set, done);
  // On a phone the button to the other round is far below its headline, which is the answer.
  const shown = useRef(set);
  useEffect(() => {
    if (shown.current === set) return;
    shown.current = set;
    if (landing.current!.getBoundingClientRect().top < 0) scrollTo({ top: 0, behavior: isStill() ? "auto" : "smooth" });
  }, [set, landing]);

  return (
    <section className="room" ref={landing} tabIndex={-1} aria-label="The forty" hidden={away} data-told={done || undefined}>
      <div className="rounds" role="group" aria-label="What changes">
        {done && checked && (
          <>
            {ROUNDS.map((round) => (
              <button
                key={round}
                type="button"
                data-do={`round-${round}`}
                aria-pressed={round === set}
                onClick={() => setSet(round)}
              >
                {capital(roundsOf(letter.company)[round])}
              </button>
            ))}
          </>
        )}
      </div>

      <div className="room-words" aria-live="polite">
        {!done ? (
          <h2 key={moment === "one" || moment === "chain" ? "you" : moment === "crowd" || moment === "ready" ? "forty" : "asking"}>
            {moment === "one" || moment === "chain"
              ? "This is you."
              : moment === "crowd" || moment === "ready"
                ? "And these are forty of you."
                : `Asking ${shortName(letter.company)}…`}
          </h2>
        ) : checked ? (
          <Results report={checked} set={set} />
        ) : (
          <Ending journey={journey} />
        )}
      </div>

      {returned ? (
        <Envelope company={letter.company} stamp={report.outcome === "refused" ? "Returned" : "No answer"} />
      ) : (
        <FortyStand
          set={set}
          result={checked && done ? result : null}
          letter={letter}
          worries={(journey.at === "asking" ? journey.sets.who.worry : journey.worry).facts}
          crowd={{
            letter: print,
            fingerprint: letter.fingerprint,
            from: again ? "chain" : "start",
            until: goesOn || report ? "ready" : "folded",
            answers,
            round: set,
            dimmed: report?.outcome === "caught",
            onMoment: setMoment,
          }}
        />
      )}

      <div className="room-next">
        {report && done ? (
          <Next journey={journey} set={set} onSet={setSet} onReply={onReply} onRequest={onRequest} onProof={onProof} />
        ) : (
          <>
            <Agents said={journey.said} company={letter.company} />
            <Checks steps={journey.at === "asking" ? journey.steps : journey.report.steps} />
          </>
        )}
      </div>
    </section>
  );
}

/** A wish without a worry is about what they ask for, so that round comes first. */
function firstRound(journey: RoomProps["journey"]): SetId {
  const { facts, wish } = journey.at === "asking" ? journey.sets.who.worry : journey.worry;
  return !facts.length && Object.keys(wish).length ? "ask" : "who";
}

type Checked = Extract<Extract<Journey, { at: "result" }>["report"], { outcome: "checked" }>;

/** Both headlines are always there, and one of them shows. */
function Results({ report: { who, ask, letter }, set }: { report: Checked; set: SetId }) {
  return (
    <>
      <div hidden={set !== "who"}>
        <h2 data-result>{who.headline}</h2>
        {who.worry && <p data-worry>{who.worry}</p>}
        {ask.worry && <p data-worry>{ask.worry}</p>}
        {who.detail && <p>{who.detail}</p>}
        {!who.different && !who.worry && <p>All forty of you got the same answer: {letter.answer}.</p>}
      </div>
      <div hidden={set !== "ask"}>
        <h2 data-result>{ask.headline}</h2>
        {ask.worry && <p data-worry={set === "ask" || undefined}>{ask.worry}</p>}
        {ask.detail && <p>{ask.detail}</p>}
        {!ask.different && !ask.worry && <p>All forty requests got the same answer: {letter.answer}.</p>}
      </div>
    </>
  );
}

function Ending({ journey }: { journey: RoomProps["journey"] }) {
  if (journey.at !== "result" || journey.report.outcome === "checked") return null;
  const { report, rehearsed, letter } = journey;
  const company = shortName(letter.company);
  const words = {
    caught: rehearsed
      ? `You asked ${company} to cheat, and the check caught it. No answers are shown.`
      : "No answers are shown, because not every check passed.",
    refused: rehearsed
      ? `You asked ${company} to refuse. A real company can do that too, and then you can still ask it in writing.`
      : "That says nothing about you, good or bad. You can still ask them in writing.",
    unreachable: "Your letter is still here, and nothing about it has changed.",
  };
  return (
    <>
      <h2 data-result>{report.headline}</h2>
      <p>{words[report.outcome]}</p>
    </>
  );
}

interface NextProps extends Pick<RoomProps, "journey" | "onReply" | "onRequest" | "onProof"> {
  set: SetId;
  onSet(set: SetId): void;
}

/** One thing to do next, and at most one other. */
function Next({ journey, set, onSet, onReply, onRequest, onProof }: NextProps) {
  if (journey.at !== "result") return null;
  const { report, application, rehearsed, letter } = journey;
  const company = shortName(letter.company);
  const write = (className: string) => (
    <button type="button" className={className} data-do="write-request" onClick={onRequest}>
      Write to {company}
    </button>
  );
  const reopen = (
    <button type="button" className="side-button" onClick={openAgain}>
      Open the letter again
    </button>
  );
  const honestly = (
    <button type="button" className="main-button" data-do="ask-again" onClick={() => send()}>
      Ask again, honestly
    </button>
  );

  if (report.outcome === "caught") {
    return (
      <>
        {rehearsed ? honestly : write("main-button")}
        <button type="button" className="side-button" data-do="proof" onClick={onProof}>
          See what didn’t fit
        </button>
      </>
    );
  }
  if (report.outcome === "refused") {
    return (
      <>
        {rehearsed ? honestly : write("main-button")}
        {rehearsed ? write("side-button") : reopen}
      </>
    );
  }
  if (report.outcome === "unreachable") {
    return (
      <>
        <button type="button" className="main-button" data-do="ask-again" onClick={() => send(rehearsed)}>
          Try again
        </button>
        {reopen}
      </>
    );
  }

  const lookAgain = (className: string) => (
    <button type="button" className={className} data-do="reply" onClick={() => onReply("look-again")}>
      Ask for a second look
    </button>
  );
  if (set === "who") {
    const earlier = SAMPLES.find(({ person, ai }) => person === application.person && ai === "whole-form" && application.ai === "money-only");
    // Once who they are turned a no into a yes, that is what to write about first.
    const strong = report.who.different > 0 && letter.answer === "no";
    return (
      <>
        {strong && lookAgain("main-button")}
        <button type="button" className={strong ? "side-button" : "main-button"} data-do="round-next" onClick={() => onSet("ask")}>
          Now change {roundsOf(letter.company).ask}
        </button>
        {earlier && (
          <div className="next-with-why">
            <button type="button" className="side-button" data-do="ask-earlier" onClick={() => askEarlier(earlier.id)}>
              Ask the AI they used before
            </button>
            <p>It read who you are, too.</p>
          </div>
        )}
      </>
    );
  }
  const next = nextSample(application);
  const another = (className: string) => (
    <button type="button" className={className} data-do="next-letter" onClick={() => openLetter(next.id)}>
      Try {next.person.split(" ")[0]}’s letter
    </button>
  );
  if (letter.answer === "yes") return another("main-button");
  return (
    <>
      {report.ask.nearest ? (
        <button type="button" className="main-button" data-do="reply" onClick={() => onReply("apply")}>
          Write back and ask for that
        </button>
      ) : (
        lookAgain("main-button")
      )}
      {another("side-button")}
    </>
  );
}

/** Opens the letter their earlier AI wrote, and goes straight to what would be sent. */
async function askEarlier(id: string): Promise<void> {
  await openLetter(id);
  const now = currentJourney();
  if (now.at === "letter" && now.application.id === id) prepare();
}

