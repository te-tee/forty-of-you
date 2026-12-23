import { useEffect, useState } from "react";
import { AgentPanel, SiteFrame } from "@forty/ui";
import { keylessAgents } from "@forty/keyless";
import { readSeals, type Seal } from "@forty/protocol";
import { witness } from "./witness.ts";

export function App() {
  const [seals, setSeals] = useState<Seal[] | null>(null);
  useEffect(() => {
    readSeals().then(setSeals, () => setSeals([]));
  }, []);

  return (
    <SiteFrame name={witness.name} kind={witness.kind}>
      <h1>We keep a sealed fingerprint of each company’s AI.</h1>
      <p>
        A company leaves the fingerprint here before anyone applies. If it later answers with a kinder AI, the
        fingerprints no longer match, and anyone can see it.
      </p>
      {seals?.length ? (
        <ul>
          {seals.map((seal) => (
            <li key={seal.fingerprint}>
              {seal.company}, {seal.ai}, since{" "}
              <time dateTime={seal.lodgedAt}>
                {new Date(seal.lodgedAt).toLocaleDateString("en-GB", { dateStyle: "long", timeZone: "UTC" })}
              </time>
              <br />
              <code>{seal.fingerprint}</code>
            </li>
          ))}
        </ul>
      ) : (
        <p>No company has lodged a fingerprint yet.</p>
      )}
      <AgentPanel
        withoutKey={keylessAgents}
        heading={`Ask ${witness.name}`}
        intro="Ask which fingerprints we hold, and since when."
        greeting="I can tell you which fingerprints we hold and since when. I never saw what is inside any AI."
      />
    </SiteFrame>
  );
}
