import type { CheckId, CheckStep } from "@forty/protocol";

/** What each check is called while it runs. The proof panel says it in full. */
const NAMES: Record<CheckId, string> = {
  letter: "The letter is signed",
  seal: "The AI is the sealed one",
  "about-you": "It read your form",
  proof: "The proof holds",
  "same-answer": "Same answer as the letter",
};

const STATES = { waiting: "waiting", running: "checking", passed: "passed", failed: "failed" };

export function Checks({ steps }: { steps: CheckStep[] }) {
  return (
    <ol className="checks" aria-label="What your browser is checking">
      {steps.map(({ id, state }) => (
        <li key={id} data-state={state}>
          {NAMES[id]}
          <span className="unseen">, {STATES[state]}</span>
        </li>
      ))}
    </ol>
  );
}

/** Every check in full, with what it found. */
export function ChecksInFull({ steps }: { steps: CheckStep[] }) {
  return (
    <ol className="checks-in-full">
      {steps.map(({ id, state, label, detail }) => (
        <li key={id} data-state={state}>
          <b>{label}</b>
          <span className="unseen">, {STATES[state]}. </span>
          <p>{detail ?? (state === "waiting" ? "Not checked, because an earlier check stopped it." : "")}</p>
        </li>
      ))}
    </ol>
  );
}
