import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { drawChain, type Figure, type Paper } from "./paper/figure.ts";
import { clamp, ease, isStill, seconds, spring } from "./paper/motion.ts";
import { TALL } from "./paper/shape.ts";
import { weaveFor } from "./paper/weave.ts";

/** Something one of the figures wonders. */
export interface Question {
  id: string;
  text: string;
}

export interface FriezeProps {
  /** What the figures wonder, one at a time. */
  questions?: Question[];
  /** Called with the question a figure asks now, so that the page can point to what it is about. */
  onQuestion?(id: string | null): void;
  /** True while the visitor is busy, so that nobody interrupts. */
  quiet?: boolean;
  /** Ten short texts under the ten figures in the middle. Where the figures are small, only some of them fit. */
  captions?: string[];
  /** They turn to a yes, one after another. */
  cheering?: boolean;
  /** Whose pattern a yes shows on its back. */
  fingerprint?: string;
}

const HEADROOM = 46;
const LARGEST = 82;
const SMALLEST = 46;
const ON_A_PHONE = 56;
const EVERY = 3.6;
/** A caption narrower than this breaks into a line for every word. */
const CAPTION = 92;
/** Places a question comes from, one after another, so that it wanders. */
const WANDER = [2, 5, 3, 6, 1, 4];

function paperOn(line: HTMLElement, fingerprint: string): Paper {
  const colour = (name: string) => getComputedStyle(line).getPropertyValue(name).trim();
  return {
    room: "#ffffff",
    front: "#ffffff",
    frontShade: "#e6edea",
    edge: "#93a39c",
    back: colour("--green"),
    backShade: colour("--green-deep"),
    backEdge: "#083d30",
    tint: "#a9dcc6",
    tintShade: "#93cdb4",
    outline: "#000000",
    shadow: "rgb(18 48 40 / 0.9)",
    cast: 0.34,
    weave: weaveFor(fingerprint, "#a9dcc6"),
  };
}

interface Line {
  count: number;
  width: number;
  left: number;
  feet: number;
  height: number;
}

/** A chain of paper people along the foot of the page. Decoration, apart from what they wonder. */
export function Frieze({ questions, onQuestion, quiet, captions, cheering, fingerprint = "" }: FriezeProps) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [line, setLine] = useState<Line | null>(null);
  const [asking, setAsking] = useState<{ figure: number; text: string } | null>(null);
  const asks = useRef(-1);
  const wondering = useRef<number[]>([]);
  const begun = useRef(0);

  // It takes the room that is left above the edge of the screen, and is smaller where there is less.
  const hasCaptions = Boolean(captions);
  useLayoutEffect(() => {
    const measure = () => {
      const element = root.current;
      // The fonts may come after the page has moved on.
      if (!element) return;
      const wide = element.clientWidth;
      const phone = innerWidth <= 900;
      const below = hasCaptions && !phone ? 58 : 26;
      element.style.marginTop = "0px";
      const shelf = (element.nextElementSibling as HTMLElement | null)?.offsetHeight ?? 0;
      const free = innerHeight - shelf - element.getBoundingClientRect().top - scrollY;
      const width = phone ? ON_A_PHONE : clamp((free - 6 - below) / TALL, SMALLEST, LARGEST);
      const height = width * TALL + HEADROOM + below;
      element.style.marginTop = phone ? "-22px" : `${Math.max(8 - HEADROOM, free - height)}px`;
      const count = Math.ceil(wide / width) + 1;
      setLine({ count, width, left: (wide - count * width) / 2, feet: HEADROOM + width * TALL, height });
    };
    measure();
    void document.fonts.ready.then(measure);
    // Only the height of what stands above it matters, never its own.
    const watch = new ResizeObserver(measure);
    for (const above of root.current!.parentElement!.children) if (above !== root.current) watch.observe(above);
    addEventListener("resize", measure);
    return () => {
      watch.disconnect();
      removeEventListener("resize", measure);
    };
  }, [hasCaptions]);

  // What they wonder.
  const list = JSON.stringify(questions ?? []);
  useEffect(() => {
    const all = JSON.parse(list) as Question[];
    if (!line || !all.length || quiet) return;
    let next = 0;
    let shown = 0;
    const wonder = () => {
      const { count, width, left } = line;
      const seen = Array.from({ length: count }, (_, index) => index).filter((index) => {
        const x = left + (index + 0.5) * width;
        return x > 100 && x < root.current!.clientWidth - 100;
      });
      const question = all[next % all.length]!;
      const figure = seen[WANDER[next % WANDER.length]! % seen.length] ?? 0;
      next += 1;
      asks.current = figure;
      setAsking(null);
      onQuestion?.(null);
      clearTimeout(shown);
      shown = window.setTimeout(() => {
        setAsking({ figure, text: question.text });
        onQuestion?.(question.id);
      }, 280);
    };
    const first = window.setTimeout(wonder, isStill() ? 0 : 900);
    // Nothing changes by itself for someone who asked for less motion.
    const again = isStill() ? 0 : window.setInterval(() => document.hidden || wonder(), EVERY * 1000);
    return () => {
      clearTimeout(first);
      clearTimeout(shown);
      clearInterval(again);
      asks.current = -1;
      setAsking(null);
      onQuestion?.(null);
    };
  }, [line, list, quiet, onQuestion]);

  // The drawing.
  useEffect(() => {
    if (!line) return;
    const { count, width, left, feet, height } = line;
    const element = canvas.current!;
    const wide = root.current!.clientWidth;
    const dots = Math.min(2, devicePixelRatio || 1);
    element.width = wide * dots;
    element.height = height * dots;
    element.style.height = `${height}px`;
    const ctx = element.getContext("2d")!;
    ctx.scale(dots, dots);
    const paper = paperOn(root.current!, fingerprint);
    begun.current ||= seconds();
    const anchor = Math.round((wide * 0.66 - left) / width);
    let frame = 0;

    const draw = () => {
      const now = seconds() - begun.current;
      const still = isStill();
      const open = Array.from({ length: count }, (_, index) =>
        still ? 1 : spring((now - 0.1 - Math.abs(index - anchor) * 0.06) / 0.7),
      );
      let x = left + (anchor - open.slice(0, anchor).reduce((sum, part) => sum + part, 0)) * width;
      const chain = open.map((opened, index): Figure => {
        const goal = asks.current === index ? 1 : 0;
        const was = wondering.current[index] ?? 0;
        const tint = still || Math.abs(goal - was) < 0.01 ? goal : was + (goal - was) * 0.14;
        wondering.current[index] = tint;
        const won = !cheering || index < 2 ? 0 : still ? 1 : clamp((now - 1.1 - index * 0.05) / 0.6);
        x += opened * width;
        return {
          x: x - (opened * width) / 2,
          y: feet,
          width,
          open: opened,
          leansRight: index % 2 === 1,
          turn: ease(won),
          arms: spring(won * 1.4 - 0.4),
          lift: Math.sin(won * Math.PI) * width * 0.12,
          fade: 0,
          tint,
        };
      });
      ctx.clearRect(0, 0, wide, height);
      drawChain(ctx, chain, paper);
      const settled =
        now > 0.8 + count * 0.06 + (cheering ? 1.8 : 0) &&
        chain.every(({ tint }, index) => tint === (asks.current === index ? 1 : 0));
      if (!still && !settled) frame = requestAnimationFrame(draw);
    };
    draw();
    // Off the screen there is nothing to draw.
    const watch = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry?.isIntersecting) draw();
    });
    watch.observe(element);
    return () => {
      watch.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [line, cheering, fingerprint, asking]);

  const middle = line && Math.floor((line.count - 10) / 2);
  const every = line ? Math.ceil(CAPTION / line.width) : 1;
  return (
    <div className="frieze" ref={root} aria-hidden="true">
      <canvas ref={canvas} />
      {line && asking && (
        <p className="frieze-says" style={{ left: line.left + (asking.figure + 0.5) * line.width, top: HEADROOM - 12 }}>
          {asking.text}
        </p>
      )}
      {line && middle !== null && middle >= 0 && captions && (
        <ol className="frieze-captions">
          {captions.slice(0, 10).map(
            (caption, index) =>
              index % every === 0 && (
                <li
                  key={index}
                  style={{ left: line.left + (middle + index + 0.5) * line.width, top: line.feet + 10, width: every * line.width - 8 }}
                >
                  {caption}
                </li>
              ),
          )}
        </ol>
      )}
    </div>
  );
}
