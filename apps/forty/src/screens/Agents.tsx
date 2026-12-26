import type { Said } from "../check/asker.ts";
import { ABOUT } from "../about.ts";

/** What the other sites' agents say, in their own words, while ours asks them. */
export function Agents({ said, company }: { said: Said[]; company: string }) {
  if (!said.length) return null;
  const everyone = [...ABOUT.witnesses.map(({ name }) => name), company];
  return (
    <ul className="agents" aria-label="What the other sites’ agents say">
      {everyone.map((name) => {
        const one = said.find((exchange) => exchange.name === name);
        return (
          <li key={name} data-state={one ? (one.said === null ? "asked" : "said") : "waiting"}>
            <b>{name}’s agent</b>
            <p>{one ? (one.said ?? "Asked…") : ""}</p>
          </li>
        );
      })}
    </ul>
  );
}

/** The whole conversation, for the proof panel. */
export function AgentsInFull({ said }: { said: Said[] }) {
  return (
    <ul className="talk">
      {said.map(({ name, asked, said: answer }) => (
        <li key={name}>
          <p>
            <b>Our agent to {name}</b>
            {asked}
          </p>
          {answer && (
            <p>
              <b>{name}’s agent</b>
              {answer}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}
