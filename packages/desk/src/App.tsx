import { origins } from "@forty/agent-site/origins";
import { keylessAgents } from "@forty/keyless";
import { AgentPanel, SiteFrame } from "@forty/ui";
import { desk } from "./desk.ts";

export function App() {
  return (
    <SiteFrame name={desk.name} kind={desk.kind}>
      <h1>We let you check our AI.</h1>
      <p>{desk.invented}</p>
      <p>{desk.ai}</p>
      <p>{desk.reads}</p>
      <p>{desk.hidden}</p>
      <p>
        {desk.checking} <a href={origins.forty}>Open Forty of You</a>.
      </p>
      <AgentPanel
        withoutKey={keylessAgents}
        heading={`Ask ${desk.short}`}
        intro="Ask which facts our AI reads, or how to check a decision."
        greeting="I can explain what our AI reads and how to check a decision letter. I can't change a decision."
      />
    </SiteFrame>
  );
}
