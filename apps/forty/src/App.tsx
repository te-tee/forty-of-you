import { AgentPanel, SiteFrame } from "@forty/ui";
import { useEffect, useSyncExternalStore } from "react";
import { ABOUT } from "./about.ts";
import { currentJourney, onJourney, openLetter } from "./journey.ts";
import { JourneyScreen } from "./screens.tsx";
import { SAMPLES } from "./samples.ts";

export function App() {
  const journey = useSyncExternalStore(onJourney, currentJourney);
  useEffect(() => {
    void openLetter(SAMPLES[0]!.id);
  }, []);

  return (
    <SiteFrame name="Forty of You" kind="An independent check">
      <h1>See exactly what this AI would have answered if things had been different.</h1>
      <JourneyScreen journey={journey} />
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
        The lender is <a href={ABOUT.lender.page}>{ABOUT.lender.name}</a>. Three other sites each hold a fingerprint of
        its AI:{" "}
        {ABOUT.witnesses.map(({ name, page }, index) => (
          <span key={name}>
            {index > 0 && ", "}
            <a href={page}>{name}</a>
          </span>
        ))}
        .
      </p>
      <AgentPanel
        heading="Ask the guide"
        intro="Say what worries you about a decision, in your own words."
        greeting="Tell me what worries you about the decision, and I'll say what we could change to test it."
      />
    </SiteFrame>
  );
}
