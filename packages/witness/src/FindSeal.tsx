import type { Seal } from "@forty/protocol";
import { useState } from "react";
import { longDate } from "./date.ts";

/** Shorter than this, two fingerprints could begin the same by chance. */
const ENOUGH = 8;

/** Anyone with a letter can compare its fingerprint with the ones held here. */
export function FindSeal({ seals }: { seals: Seal[] }) {
  const [text, setText] = useState("");
  const typed = text.toLowerCase().replace(/[^0-9a-f]/g, "");
  const found = seals.find(({ fingerprint }) => fingerprint.startsWith(typed));
  return (
    <div>
      <h2 id="check">Is yours among them?</h2>
      <label className="find">
        The fingerprint on a letter, or how it begins
        <input value={text} onChange={(event) => setText(event.target.value)} maxLength={90} autoComplete="off" spellCheck={false} />
      </label>
      <p role="status">
        {typed.length < ENOUGH
          ? `Type at least ${ENOUGH} of its letters and numbers.`
          : found
            ? `Yes. That is ${found.ai} by ${found.company}, held since ${longDate(found.lodgedAt)}.`
            : "No. We do not hold a fingerprint that begins like that."}
      </p>
    </div>
  );
}
