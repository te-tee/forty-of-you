import type { AgentHandle } from "@forty/agent-site/client";
import { keylessAgents } from "@forty/keyless";
import { played } from "@forty/on-device";
import { COMPANIES } from "@forty/protocol";
import { AgentPanel, Mark, SiteFrame, Weave } from "@forty/ui";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { SAMPLES } from "./applications.ts";
import { agentsAreHere, currentJourney, onJourney, openLetter } from "./journey.ts";
import { caseOf, newCase, type OwnCase } from "./ownCase.ts";
import { keptTests, SOME_ARE_KEPT } from "./aiTest/kept.ts";
import { QUESTIONS, type Question } from "./aiTest/questions.ts";
import type { Run, TestFile } from "./aiTest/run.ts";
import { openChatTask, readWorryOnPage } from "./reading/onPage.ts";
import type { ReplyKind } from "./replyLetter.ts";
import { closeRequest, openRealLetter, openRequest } from "./request.ts";
import { AiTestScreen } from "./screens/AiTestScreen.tsx";
import { CheckScreen } from "./screens/CheckScreen.tsx";
import { CaseScreen } from "./screens/CaseScreen.tsx";
import { HowItWorks } from "./screens/HowItWorks.tsx";
import { LetterScreen } from "./screens/LetterScreen.tsx";
import { ProofPanel } from "./screens/ProofPanel.tsx";
import { RealAi } from "./screens/RealAi.tsx";
import { ReplyScreen } from "./screens/ReplyScreen.tsx";
import { RequestScreen, useRequest } from "./screens/RequestScreen.tsx";
import { Room } from "./screens/Room.tsx";
import { SendScreen } from "./screens/SendScreen.tsx";
import { Story } from "./screens/Story.tsx";

const REAL_LETTER = "#real-letter";
const CHECK = "#check";
const AI_TEST = "#ai-test";

const showRealAi = (agent: AgentHandle) => <RealAi agent={agent} />;

/** One about their result, one for a witness, and one that the site will not judge. */
const EXAMPLES = ["What does this result mean?", "Since when has the library held the fingerprints?", "Is this racial discrimination?"];

const DIALOGS = {
  ask_company: {
    title: "Ask the company?",
    sentence: "Your letter and eighty versions of you go to the company that wrote it, as numbers. This cannot be taken back.",
    confirm: "Ask the company",
    decline: "Not now",
  },
  apply: {
    title: "Send this form?",
    sentence: "What you said about yourself goes to an invented company, which writes a letter and keeps nothing. This cannot be taken back.",
    confirm: "Send the form",
    decline: "Not now",
  },
};

export function App() {
  const journey = useSyncExternalStore(onJourney, currentJourney);
  const request = useRequest();
  const [agent, setAgent] = useState<AgentHandle | null>(null);
  // What the guide said stays in view when its answer moves the page on.
  const [said, setSaid] = useState<string | null>(null);
  const [reply, setReply] = useState<{ kind: ReplyKind; asked: number } | null>(null);
  const [plays, setPlays] = useState(false);
  const [showsProof, setShowsProof] = useState(false);
  const [showsGuide, setShowsGuide] = useState(false);
  // The visitor's own case stays filled in while they look at something else.
  const [own, setOwn] = useState(() => newCase(COMPANIES[0]!.id));
  const [fillsIn, setFillsIn] = useState(false);
  const [checksFile, setChecksFile] = useState(false);
  const [testsAi, setTestsAi] = useState(false);
  const met = useRef<AgentHandle | null>(null);
  const meet = useCallback((handle: AgentHandle) => {
    met.current = handle;
    setAgent(handle);
    agentsAreHere(handle);
  }, []);
  const hearQuestion = useCallback((text: string) => openChatTask(met.current, text), []);
  const endStory = useCallback(() => setPlays(false), []);
  const closeGuide = useCallback(() => setShowsGuide(false), []);

  useEffect(() => {
    void openLetter(SAMPLES[0]!.id);
  }, []);

  const checked = journey.at === "result" && journey.report.outcome === "checked" ? journey.report : null;
  // A letter back belongs to the answers it was written from.
  const writing = checked && journey.at === "result" && reply?.asked === journey.asked ? reply.kind : null;
  const inRoom = journey.at === "asking" || journey.at === "result";
  const screen = testsAi ? "ai-test" : checksFile ? "check" : request ? "request" : fillsIn ? "case" : writing ? "reply" : inRoom ? "room" : journey.at;
  const { application } = journey;
  const asked = "asked" in journey ? journey.asked : 0;
  const cover = () => {
    closeRequest();
    setFillsIn(false);
    setChecksFile(false);
    setTestsAi(false);
  };
  // The guide, or a form that was sent, moves the journey on while something else lies over it.
  useEffect(cover, [journey.at, application, asked]);
  // A link straight to the letter that works with any company. It comes last, so that nothing covers it.
  useEffect(() => {
    const follow = () => {
      setChecksFile(location.hash === CHECK);
      setTestsAi(location.hash === AI_TEST);
      if (location.hash === REAL_LETTER) openRealLetter();
    };
    follow();
    addEventListener("hashchange", follow);
    return () => removeEventListener("hashchange", follow);
  }, []);
  useEffect(() => {
    if (scrollY) scrollTo(0, 0);
  }, [screen, application]);
  useEffect(() => {
    if (screen === "letter" || screen === "room") setSaid((now) => (screen === "room" ? null : now));
  }, [screen]);

  // The story plays on the journey itself, so it ends when something else lies over that.
  const covered = testsAi || checksFile || request !== null || fillsIn;
  useEffect(() => {
    if (covered) setPlays(false);
  }, [covered]);
  const leavePage = () => {
    history.replaceState(null, "", location.pathname);
    setChecksFile(false);
    setTestsAi(false);
  };

  const open = (sample: string) => {
    cover();
    void openLetter(sample);
  };
  const goHome = () => {
    setSaid(null);
    open(SAMPLES[0]!.id);
  };
  const playStory = () => {
    goHome();
    setShowsGuide(false);
    setPlays(true);
  };
  /** Plays what a real model once made of someone's words. Only its decisions are from then. */
  const playRun = async ({ about, words }: Question, { steps, round }: Run, { model, startedAt }: TestFile) => {
    leavePage();
    setSaid(null);
    await openLetter(about);
    await readWorryOnPage(agent!, words, { model: played(model, steps), reader: { name: model, real: true, kept: { on: startedAt, round } } });
  };
  /** The first run of the newest kept test that handed something in for a letter on this page. */
  const watchOne = async () => {
    const [file] = await keptTests();
    for (const run of file?.runs ?? []) {
      const question = QUESTIONS.find(({ id }) => id === run.question)!;
      if (run.choice && question.about !== "pasted") return playRun(question, run, file!);
    }
  };
  const fillIn = (next: OwnCase) => {
    setSaid(null);
    closeRequest();
    setOwn(next);
    setFillsIn(true);
  };

  return (
    <SiteFrame
      name="Forty of You"
      kind="An independent check"
      mark={<Mark />}
      tone={screen === "room" ? "dark" : "light"}
      onHome={goHome}
      actions={
        <>
          <button type="button" data-do="proof" onClick={() => setShowsProof(true)}>
            {checked ? (
              <span className="checked-seal">
                <Weave fingerprint={checked.letter.fingerprint} colour="#2fbf8a" thread="#0d5a40" size={78} />
                <span>
                  Checked<span className="where-wide">: same AI</span>
                </span>
              </span>
            ) : (
              "How we know"
            )}
          </button>
          <button type="button" data-do="guide" aria-expanded={showsGuide} onClick={() => setShowsGuide(!showsGuide)}>
            Guide
          </button>
        </>
      }
    >
      {inRoom && (
        <Room
          key={journey.asked}
          journey={journey}
          away={screen !== "room"}
          onReply={(kind) => setReply({ kind, asked: journey.asked })}
          onRequest={() => openRequest()}
          onProof={() => setShowsProof(true)}
        />
      )}
      {testsAi ? (
        <AiTestScreen agent={agent} onBack={leavePage} onPlay={playRun} />
      ) : checksFile ? (
        <CheckScreen onBack={leavePage} />
      ) : request ? (
        <RequestScreen request={request} agent={agent} onBack={closeRequest} />
      ) : fillsIn ? (
        <CaseScreen own={own} onChange={setOwn} onOpen={open} onOther={openRealLetter} />
      ) : writing && checked ? (
        <ReplyScreen report={checked} kind={writing} onBack={() => setReply(null)} />
      ) : journey.at === "letter" ? (
        <LetterScreen
          journey={journey}
          agent={agent}
          said={said}
          onReply={setSaid}
          onOwn={() => fillIn(own)}
          onRealLetter={openRealLetter}
          onPlay={playStory}
          onWatch={SOME_ARE_KEPT && agent?.needsKey ? watchOne : null}
          onChangeOwn={() => fillIn(caseOf(application, own))}
        />
      ) : journey.at === "send" ? (
        <SendScreen journey={journey} agent={agent} />
      ) : null}

      <HowItWorks letter={journey.letter} onRealLetter={openRealLetter}>
        <AgentPanel
          heading="Ask the guide"
          intro="Say what worries you about a decision, in your own words. The guide can also ask the companies’ and the witnesses’ own assistants for you."
          examples={EXAMPLES}
          extra={showRealAi}
          onQuestion={hearQuestion}
          withoutKey={keylessAgents}
          onReady={meet}
          dialogs={DIALOGS}
          greeting="Tell me what worries you about the decision, and I'll say what we could change to test it."
          beside={showsGuide}
          onClose={closeGuide}
        />
      </HowItWorks>
      {plays && <Story onEnd={endStory} onAgain={goHome} />}
      {showsProof && <ProofPanel journey={journey} onClose={() => setShowsProof(false)} />}
    </SiteFrame>
  );
}
