import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { play, Stopped, STORY } from "../story.ts";

const pageItself = () => document.querySelector(".site") ?? document.body;

/** Plays Kenya's story on the page itself, with a line of words. Any press of the visitor's own ends it. */
export function Story({ onEnd, onAgain }: { onEnd(): void; onAgain(): void }) {
  const [at, setAt] = useState<number | "end" | "stuck">(0);
  const [paused, setPaused] = useState(false);
  const isPaused = useRef(false);
  isPaused.current = paused;
  const bar = useRef<HTMLDivElement>(null);
  // While the proof is open, everything outside that dialog is out of reach.
  const [place, setPlace] = useState(pageItself);

  useEffect(() => {
    const story = new AbortController();
    const show = (scene: number) => {
      const next = STORY[scene + 1];
      const inPanel = STORY[scene]!.when.startsWith(".panel") && next !== undefined;
      setPlace((inPanel && document.querySelector("dialog.panel[open]")) || pageItself());
      setAt(scene);
    };
    play(STORY, { signal: story.signal, isPaused: () => isPaused.current, onScene: show })
      .then(() => setAt("end"))
      .catch((problem: unknown) => {
        if (problem instanceof Stopped) return;
        console.warn(problem);
        setPlace(pageItself());
        setAt("stuck");
      });
    const takeOver = (event: Event) => {
      if (event.isTrusted && !bar.current?.contains(event.target as Node)) onEnd();
    };
    // The story's own presses are not trusted ones. A press by keyboard is a click without a pointer.
    for (const kind of ["pointerdown", "click"]) addEventListener(kind, takeOver, true);
    return () => {
      story.abort();
      for (const kind of ["pointerdown", "click"]) removeEventListener(kind, takeOver, true);
    };
  }, [onEnd]);

  const over = typeof at === "string";
  return createPortal(
    <div className="story" data-asking={(typeof at === "number" && STORY[at]!.when.startsWith(".room .room-words")) || undefined} ref={bar} role="region" aria-label="Kenya’s story">
      <p role="status">
        {at === "end"
          ? "That was Kenya’s story. Now it is your turn."
          : at === "stuck"
            ? "One of the sites did not answer, so the story stops here. You can go on yourself."
            : STORY[at]!.say}
      </p>
      <div>
        {over ? (
          <button
            type="button"
            className="main-button"
            data-do="story-own"
            onClick={() => {
              onEnd();
              onAgain();
            }}
          >
            Ask your own question
          </button>
        ) : (
          <button type="button" className="side-button" data-do="story-pause" onClick={() => setPaused(!paused)}>
            {paused ? "Go on" : "Pause"}
          </button>
        )}
        <button type="button" className="side-button" data-do="story-stop" onClick={onEnd}>
          {over ? "Close" : "Stop"}
        </button>
      </div>
      {!over && (
        <ol aria-hidden="true">
          {STORY.map((_, index) => (
            <li key={index} data-on={index <= at || undefined} />
          ))}
        </ol>
      )}
    </div>,
    place,
  );
}
