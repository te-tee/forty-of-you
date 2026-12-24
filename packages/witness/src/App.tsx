import { origins } from "@forty/agent-site/origins";
import { keylessAgents } from "@forty/keyless";
import { readSeals, type Seal } from "@forty/protocol";
import { AgentPanel, SiteFrame, Weave } from "@forty/ui";
import { useEffect, useState } from "react";
import { longDate } from "./date.ts";
import { FindSeal } from "./FindSeal.tsx";
import { witness } from "./witness.ts";

export function App() {
  const [seals, setSeals] = useState<Seal[] | null>(null);
  useEffect(() => {
    readSeals().then(setSeals, () => setSeals([]));
  }, []);

  return (
    <SiteFrame name={witness.name} kind={witness.kind} accent={witness.color}>
      <div className="page witness">
        <h1>We keep a sealed fingerprint of each company’s AI.</h1>
        <p className="lead">
          A company leaves the fingerprint here before anyone applies. If it later answers with a kinder AI, the
          fingerprints no longer match, and anyone can see it.
        </p>

        <section className="page-section" aria-labelledby="held">
          <h2 id="held">What we hold</h2>
          {seals?.length ? (
            <ul className="seals">
              {seals.map((seal) => (
                <li key={seal.fingerprint}>
                  <Weave
                    className="seal-cloth"
                    fingerprint={seal.fingerprint}
                    colour={witness.color}
                    thread="#ffffff"
                    size={440}
                    threads={20}
                  />
                  <div>
                    <h3>{seal.ai}</h3>
                    <p>{seal.company}</p>
                    <p>
                      Held since <time dateTime={seal.lodgedAt}>{longDate(seal.lodgedAt)}</time>
                    </p>
                    <code>{seal.fingerprint.match(/.{1,8}/g)!.join(" ")}</code>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="lead" role="status">
              {seals ? "No company has lodged a fingerprint yet." : "Opening the list…"}
            </p>
          )}
        </section>

        {seals && seals.length > 0 && (
          <section className="page-section witness-check" aria-labelledby="check">
            <FindSeal seals={seals} />
            <div>
              <h2>Let your browser do it</h2>
              <p className="lead">
                Forty of You asks us and two other sites, and compares what we hold with the AI that decided a letter. We
                never learn whose letter it is.
              </p>
              <a className="main-button" href={origins.forty}>
                Open Forty of You
              </a>
            </div>
          </section>
        )}

        <section className="page-section page-agent">
          <AgentPanel
            withoutKey={keylessAgents}
            heading={`Ask ${witness.name}`}
            intro="Ask which fingerprints we hold, and since when."
            greeting="I can tell you which fingerprints we hold and since when. I never saw what is inside any AI."
          />
        </section>
      </div>
    </SiteFrame>
  );
}
