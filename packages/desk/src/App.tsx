import { origins } from "@forty/agent-site/origins";
import { keylessAgents } from "@forty/keyless";
import { companyWithId, type Group } from "@forty/protocol";
import { AgentPanel, Figure, SiteFrame } from "@forty/ui";
import { asked, desk } from "./desk.ts";

/** What each part of a form is about, in the order the page shows it. */
const PARTS: [Group, string][] = [
  ["ask", "What you ask for or send"],
  ["money", "Your money"],
  ["who", "Who you are"],
  ["stand-in", "What can stand in for it"],
];

export function App() {
  const { fields } = companyWithId(desk.company);
  const parts = PARTS.map(([group, name]) => ({ group, name, labels: fields.filter((field) => field.group === group) }));
  return (
    <SiteFrame name={desk.name} kind={desk.kind} accent={desk.color}>
      <div className="page company">
        <section className="company-top">
          <div>
            <h1>{desk.title}</h1>
            <p className="lead">{desk.checking}</p>
            <a className="main-button" href={origins.forty}>
              Open Forty of You
            </a>
          </div>
          <dl className="company-facts">
            <div>
              <dt>What it is</dt>
              <dd>{desk.ai}</dd>
            </div>
            <div>
              <dt>What we keep to ourselves</dt>
              <dd>{desk.hidden}</dd>
            </div>
            <div>
              <dt>Who we are</dt>
              <dd>{desk.invented}</dd>
            </div>
          </dl>
        </section>

        <section className="page-section" aria-labelledby="reads">
          <h2 id="reads">What our AI reads</h2>
          <p className="lead">{desk.readsLead}</p>
          <table className="reads">
            <thead>
              <tr>
                <th scope="col">On the form</th>
                {desk.ais.map(({ name }) => (
                  <th key={name} scope="col">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {parts
                .filter(({ labels }) => labels.length)
                .map(({ group, name, labels }) => (
                  <tr key={group}>
                    <th scope="row">
                      {name}
                      <small>{labels.map(({ label }) => label).join(", ")}</small>
                    </th>
                    {desk.ais.map((ai) => (
                      <td key={ai.name} data-reads={ai.reads.includes(group)}>
                        {ai.reads.includes(group) ? "Reads it" : "Does not"}
                      </td>
                    ))}
                  </tr>
                ))}
            </tbody>
          </table>
        </section>

        <section className="page-section" aria-labelledby="again">
          <h2 id="again">{desk.again.title}</h2>
          <p className="lead">{desk.again.lead}</p>
          <div className="compare">
            {asked.map((ai) => (
              <Again key={ai.name} {...ai} each={desk.again.each} />
            ))}
          </div>
        </section>

        <section className="page-section page-agent">
          <AgentPanel
            examples={["Which facts does your AI read?", `Is ${desk.short} a real company?`, "Can you show me your AI’s numbers?"]}
            withoutKey={keylessAgents}
            heading={`Ask ${desk.short}`}
            intro="Ask which facts our AI reads, or how to check a decision."
            greeting="I can explain what our AI reads and how to check a decision letter. I can't change a decision."
          />
        </section>
      </div>
    </SiteFrame>
  );
}

interface AgainProps {
  name: string;
  refused: number;
  changed: number;
  each: number;
}

/** A paper figure for people who were refused, with arms up where one change was enough for a yes. */
function Again({ name, refused, changed, each }: AgainProps) {
  const figures = (people: number) => Math.round(people / each);
  return (
    <figure>
      <figcaption>
        <h3>{name}</h3>
        <p>
          <strong>{changed ? changed.toLocaleString("en-US") : "None"}</strong> of the {refused.toLocaleString("en-US")} would
          have got a yes.{each > 1 && ` Each figure stands for ${each} people.`}
        </p>
      </figcaption>
      <div className="compare-people" aria-hidden="true">
        {Array.from({ length: figures(refused) }, (_, index) => (
          <Figure key={index} yes={index < figures(changed)} />
        ))}
      </div>
    </figure>
  );
}
