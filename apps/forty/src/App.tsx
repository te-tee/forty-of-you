import { AgentPanel, SiteFrame } from "@forty/ui";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { AgentHandle } from "@forty/agent-site/client";
import { keylessAgents } from "@forty/keyless";
import { ABOUT } from "./about.ts";
import { currentJourney, onJourney, openLetter } from "./journey.ts";
import { RequestLetter } from "./RequestLetter.tsx";
import { JourneyScreen } from "./screens.tsx";
import { SAMPLES } from "./applications.ts";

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
  const [agent, setAgent] = useState<AgentHandle | null>(null);
  useEffect(() => {
    void openLetter(SAMPLES[0]!.id);
  }, []);

  return (
    <SiteFrame name="Forty of You" kind="An independent check">
      <h1>See exactly what this AI would have answered if things had been different.</h1>
      <JourneyScreen journey={journey} agent={agent} />
      <RequestLetter />
      <h2>What it does</h2>
      <ul>
        {ABOUT.does.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <h2>What it can’t do</h2>
      <ul>
        {ABOUT.doesNot.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p>
        Two invented companies have joined: <Links to={ABOUT.companies} />. Three other sites each hold a fingerprint of
        their AIs: <Links to={ABOUT.witnesses} />.
      </p>
      <AgentPanel
        heading="Ask the guide"
        intro="Say what worries you about a decision, in your own words."
        withoutKey={keylessAgents}
        onReady={setAgent}
        dialogs={DIALOGS}
        greeting="Tell me what worries you about the decision, and I'll say what we could change to test it."
      />
    </SiteFrame>
  );
}

function Links({ to }: { to: { name: string; page: string }[] }) {
  return to.map(({ name, page }, index) => (
    <span key={name}>
      {index > 0 && ", "}
      <a href={page}>{name}</a>
    </span>
  ));
}
