import { useState } from "react";

/** Copies a letter, and says whether that worked. */
export function CopyButton({ text }: { text: string }) {
  const [said, setSaid] = useState("");
  const copy = () => {
    navigator.clipboard.writeText(text).then(
      () => setSaid("Copied. You can paste it into a mail."),
      () => setSaid("Copying did not work. Select the text instead."),
    );
  };
  return (
    <>
      <button type="button" className="main-button" data-do="copy" onClick={copy}>
        Copy the letter
      </button>
      <span className="copied" role="status">
        {said}
      </span>
    </>
  );
}
