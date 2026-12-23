import { origins } from "@forty/agent-site/origins";
import { keylessAgents } from "@forty/keyless";
import { AgentPanel, SiteFrame } from "@forty/ui";
import { LENDER } from "./lender.ts";

export function App() {
  return (
    <SiteFrame name={LENDER.name} kind="An invented lender">
      <h1>We let you check our AI.</h1>
      <p>{LENDER.ai}</p>
      <p>{LENDER.reads}</p>
      <p>{LENDER.hidden}</p>
      <p>
        {LENDER.checking} <a href={origins.forty}>Open Forty of You</a>.
      </p>
      <AgentPanel
        withoutKey={keylessAgents}
        heading="Ask Quillbrook"
        intro="Ask which facts our AI reads, or how to check a decision."
        greeting="I can explain what our AI reads and how to check a decision letter. I can't change a decision."
      />
    </SiteFrame>
  );
}
