import type { AgentHandle } from "@forty/agent-site/client";
import { useState } from "react";
import type { PageWords } from "../realLetter.words.ts";
import { readLetterOnPage } from "../reading/onPage.ts";
import type { Reading, RequestPlan } from "../reading/task.ts";
import { WONDERS } from "../requestLetter.ts";
import { LetAi } from "./Chosen.tsx";

/** As much as a long letter. */
const LONGEST = 4_000;

/** Reads a letter from a real company, so that the letter back asks about the right things. */
export function PasteBox({ agent, words }: { agent: AgentHandle | null; words: PageWords }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState<Reading<RequestPlan> | "failed" | null>(null);
  const { paste } = words;

  const read = async () => {
    if (!agent) return;
    setBusy(true);
    setFound((await readLetterOnPage(agent, text.trim())) ?? "failed");
    setBusy(false);
  };

  return (
    <div className="paste">
      <label htmlFor="paste">{paste.label}</label>
      <textarea id="paste" rows={5} maxLength={LONGEST} placeholder={paste.hint} value={text} onChange={({ target }) => setText(target.value)} />
      <div className="buttons">
        <button type="button" className="side-button" data-do="read-letter" disabled={!agent || busy || !text.trim()} onClick={read}>
          {busy ? paste.reading : paste.read}
        </button>
      </div>
      {agent && !agent.needsKey && <p className="stays-here">{paste.withKey}</p>}
      <div role="status">
        {found === "failed" ? <p className="guide-said">{paste.failed}</p> : found && <Found found={found} words={words} />}
      </div>
      {found && found !== "failed" && !found.by.real && agent && <LetAi agent={agent} label={paste.letAi} onReady={read} />}
    </div>
  );
}

function Found({ found: { plan, by }, words }: { found: Reading<RequestPlan>; words: PageWords }) {
  const { paste } = words;
  const { picks, company, reason } = plan;
  return (
    <section className="chosen" data-reader={by.real ? "ai" : "rules"}>
      <h2>{paste.found}</h2>
      <ul>
        {company && (
          <li>
            <b>{paste.company}</b> <q>{company}</q>
          </li>
        )}
        {reason && (
          <li>
            <b>{paste.reason}</b> <q>{reason}</q>
          </li>
        )}
        {picks.map(({ fact, quote, why }) => (
          <li key={fact}>
            <b>{words.wonders[WONDERS.indexOf(fact)]}</b> <q>{quote}</q>
            <p lang="en">{why}</p>
          </li>
        ))}
      </ul>
      {!picks.length && <p>{paste.nothing}</p>}
      <p className="chosen-by">{by.real ? paste.byAi.replace("{}", () => by.name) : paste.byRules}</p>
    </section>
  );
}
