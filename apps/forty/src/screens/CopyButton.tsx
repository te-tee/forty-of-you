import { useState } from "react";
import { PAGE, type PageWords } from "../realLetter.words.ts";

/** Copies a letter, and says whether that worked. */
export function CopyButton({ text, words = PAGE.en }: { text: string; words?: Pick<PageWords, "copy" | "copied" | "notCopied"> }) {
  const [said, setSaid] = useState("");
  const copy = () => {
    navigator.clipboard.writeText(text).then(
      () => setSaid(words.copied),
      () => setSaid(words.notCopied),
    );
  };
  return (
    <>
      <button type="button" className="main-button" data-do="copy" onClick={copy}>
        {words.copy}
      </button>
      <span className="copied" role="status">
        {said}
      </span>
    </>
  );
}
