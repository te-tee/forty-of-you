import { origins } from "@forty/agent-site/origins";
import { keylessAgents } from "@forty/keyless";
import { FORM_FACTS } from "@forty/protocol";
import { AgentPanel, Figure, SiteFrame } from "@forty/ui";
import { LENDER } from "./lender.ts";
import report from "../../../model/report.json" with { type: "json" };

const ACCENT = "#23395d";

/** What each part of the form is about, in the order the page shows it. */
const PARTS = [
  { name: "The loan", groups: ["ask"], now: true },
  { name: "The money", groups: ["money"], now: true },
  { name: "Who you are", groups: ["who"], now: false },
  { name: "What can stand in for it", groups: ["stand-in"], now: false },
];

export function App() {
  return (
    <SiteFrame name={LENDER.name} kind="An invented lender" accent={ACCENT}>
      <div className="page lender">
        <section className="lender-top">
          <div>
            <h1>We let you check our AI.</h1>
            <p className="lead">{LENDER.checking}</p>
            <a className="main-button" href={origins.forty}>
              Open Forty of You
            </a>
          </div>
          <dl className="lender-facts">
            <div>
              <dt>What it is</dt>
              <dd>{LENDER.ai}</dd>
            </div>
            <div>
              <dt>What we keep to ourselves</dt>
              <dd>{LENDER.hidden}</dd>
            </div>
            <div>
              <dt>Who we are</dt>
              <dd>{LENDER.invented}</dd>
            </div>
          </dl>
        </section>

        <section className="page-section" aria-labelledby="reads">
          <h2 id="reads">What our AI reads</h2>
          <p className="lead">
            Quillbrook Two, the one we use now, reads the loan and the money. Quillbrook One, the one before, read
            everything on the form.
          </p>
          <table className="reads">
            <thead>
              <tr>
                <th scope="col">On the form</th>
                <th scope="col">Quillbrook Two</th>
                <th scope="col">Quillbrook One</th>
              </tr>
            </thead>
            <tbody>
              {PARTS.map(({ name, groups, now }) => (
                <tr key={name}>
                  <th scope="row">
                    {name}
                    <small>
                      {FORM_FACTS.filter(({ group }) => groups.includes(group))
                        .map(({ label }) => label)
                        .join(", ")}
                    </small>
                  </th>
                  <td data-reads={now}>{now ? "Reads it" : "Does not"}</td>
                  <td data-reads={true}>Reads it</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="page-section" aria-labelledby="changed">
          <h2 id="changed">Why we changed it</h2>
          <p className="lead">
            Both learned from {report.applications.toLocaleString("en-US")} real mortgage decisions made in Boston in 1990.
            We asked each one again about the Black applicants it refused, with only their origin changed to White.
          </p>
          <div className="compare">
            <Again name="Quillbrook One" {...countsOf("whole-form")} />
            <Again name="Quillbrook Two" {...countsOf("money-only")} />
          </div>
        </section>

        <section className="page-section page-agent">
          <AgentPanel
            withoutKey={keylessAgents}
            heading="Ask Quillbrook"
            intro="Ask which facts our AI reads, or how to check a decision."
            greeting="I can explain what our AI reads and how to check a decision letter. I can't change a decision."
          />
        </section>
      </div>
    </SiteFrame>
  );
}

const countsOf = (ai: "whole-form" | "money-only") => ({
  refused: report[ai].black_applicants_refused,
  changed: report[ai].of_those_a_yes_with_only_origin_changed_to_white,
});

/** One paper figure for every person who was refused, with arms up where only the origin decided. */
function Again({ name, refused, changed }: { name: string; refused: number; changed: number }) {
  return (
    <figure>
      <figcaption>
        <h3>{name}</h3>
        <p>
          <strong>{changed || "None"}</strong> of the {refused} would have got a yes.
        </p>
      </figcaption>
      <div className="compare-people" aria-hidden="true">
        {Array.from({ length: refused }, (_, index) => (
          <Figure key={index} yes={index < changed} />
        ))}
      </div>
    </figure>
  );
}
