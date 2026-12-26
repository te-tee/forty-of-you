import { Figure, Weave } from "@forty/ui";
import type { ReactNode } from "react";
import { ABOUT, roundsOf } from "../about.ts";
import type { Letter } from "@forty/protocol";
import { WhyItMatters } from "./WhyItMatters.tsx";
import { shortName } from "../words.ts";

const PATTERN = "abeea682c3d9aaf76995d557ed4fa8620a761372b662b147c7250d6c6b71b305";

/** What the site does, who takes part, and the guide. It stands under every screen. */
export function HowItWorks({ letter, onRealLetter, children }: { letter: Letter | null; onRealLetter(): void; children: ReactNode }) {
  const company = shortName(letter?.company ?? ABOUT.companies[0]!.name);
  return (
    <div className="under">
      <WhyItMatters onRealLetter={onRealLetter} />
      <section id="how" className="how-section" aria-labelledby="how-title">
        <h2 id="how-title">How it works</h2>
        <ol className="how">
          <li>
            <div className="how-picture" aria-hidden="true">
              <Weave fingerprint={letter?.fingerprint ?? PATTERN} colour="#0f6a53" thread="#a9dcc6" size={220} threads={14} />
            </div>
            <h3>Before anyone applies</h3>
            <p>{company} leaves a fingerprint of its AI with three other sites. The AI itself stays secret.</p>
          </li>
          <li>
            <div className="how-picture how-chain" aria-hidden="true">
              {[false, false, true, false, false].map((yes, index) => (
                <Figure key={index} yes={yes} />
              ))}
            </div>
            <h3>When you ask</h3>
            <p>Your browser makes forty versions of you, and forty of {letter ? roundsOf(letter.company).ask : "what you ask for"}. {company}’s AI answers each one.</p>
          </li>
          <li>
            <div className="how-picture how-check" aria-hidden="true">
              <svg viewBox="0 0 120 120">
                <circle cx="60" cy="60" r="54" />
                <path d="m36 62 17 17 32-36" />
              </svg>
            </div>
            <h3>Before you see an answer</h3>
            <p>Your browser checks one proof for all of them: same AI, your form, no answer changed. If it fails, you see none.</p>
          </li>
        </ol>
      </section>

      <section className="both-sides" aria-label="What this site can and cannot do">
        <div>
          <h3>What it does</h3>
          <ul>
            {ABOUT.does.map((line) => (
              <li key={line}>{line}</li>
            ))}
            <li>
              <a href="#ai-test">How often a real AI picks right</a>
            </li>
          </ul>
        </div>
        <div>
          <h3>What it can’t do</h3>
          <ul>
            {ABOUT.doesNot.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
        <div>
          <h3>Who takes part</h3>
          <ul>
            {ABOUT.companies.map(({ name, page, kind }) => (
              <li key={name}>
                <a href={page}>{name}</a>, {kind}
              </li>
            ))}
            {ABOUT.witnesses.map(({ name, page }) => (
              <li key={name}>
                <a href={page}>{name}</a>, keeps the fingerprints
              </li>
            ))}
          </ul>
        </div>
      </section>
      {children}
    </div>
  );
}
