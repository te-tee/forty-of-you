import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { crowdHeight, drawCrowd, MOMENTS, YOU_STANDS, type Box, type Sheet, type Stage } from "./paper/crowd.ts";
import type { Paper } from "./paper/figure.ts";
import { ease, isStill, mix, seconds } from "./paper/motion.ts";
import { pieceOf, printOf } from "./paper/print.ts";
import { weaveFor } from "./paper/weave.ts";

/** A letter as it lay on the page a moment ago, ready to be folded. */
export interface LetterPrint {
  sheet: Sheet;
  piece: HTMLCanvasElement;
}

/** Takes a picture of a letter that is about to leave the page. */
export function takePrint(letter: HTMLElement, answer: string): LetterPrint {
  const { left, top, width, height } = letter.getBoundingClientRect();
  const scale = Math.min(2, devicePixelRatio || 1);
  // A letter that was scrolled away still comes from somewhere one can see.
  const y = Math.min(Math.max(top, -height / 2), innerHeight * 0.5);
  return { sheet: { box: { x: left, y, width, height }, print: printOf(letter, scale * 1.25), scale }, piece: pieceOf(letter, answer) };
}

export type Moment = keyof typeof MOMENTS;

export interface CrowdLayout {
  stage: Stage;
  /** True where the front row is too small to press. */
  phone: boolean;
  /** Where "you" stands. */
  youX: number;
}

export interface CrowdProps {
  letter: LetterPrint;
  fingerprint: string;
  /** Where the story starts, and how far it may go for now. */
  from?: "start" | Moment;
  until?: Moment;
  answers: boolean[] | null;
  /** The depth of each row. */
  depths: number[];
  /** Another value lets the answers turn over again. */
  round: string;
  hovered?: number;
  focused?: number;
  /** For answers that do not count. */
  dimmed?: boolean;
  /** Called as the story reaches each moment. */
  onMoment?(moment: Moment): void;
  /** What stands on top of the drawing, once the page knows where that is. */
  children(layout: CrowdLayout): ReactNode;
}

/** Everything the drawing needs that changes without a new render. */
interface Clock {
  time: number;
  last: number;
  answeredAt: number | null;
  told: Set<Moment>;
  depths: { from: number[]; to: number[]; at: number };
}

const ORDER = Object.entries(MOMENTS).sort(([, a], [, b]) => a - b) as [Moment, number][];
const CAPTIONS = 86;
const LABELS = 330;
const LARGEST = 92;

function measureStage(area: HTMLElement): CrowdLayout {
  const room = area.offsetParent!.getBoundingClientRect();
  const box = area.getBoundingClientRect();
  const phone = innerWidth <= 900;
  const spread = phone ? 1.95 : innerHeight < 840 ? 0.86 : 1;
  let width = phone ? box.width / 11.1 : Math.min((box.width - LABELS) / 11.2, LARGEST);
  const free = box.height - CAPTIONS;
  if (!phone) while (width > 24 && crowdHeight(width, spread) > free) width -= 1;
  const height = crowdHeight(width, spread);
  const stage = {
    x: box.left - room.left + box.width / 2 + (phone ? width * 0.55 : 0),
    y: box.top - room.top + (phone ? height : Math.min(free, height + Math.max(0, free - height) * 0.6)),
    width,
    spread,
  };
  if (phone) area.style.height = `${height + 10}px`;
  else area.style.removeProperty("height");
  return { stage, phone, youX: stage.x - width * YOU_STANDS };
}

function paperIn(area: HTMLElement, fingerprint: string, piece: HTMLCanvasElement): Paper {
  const colour = (name: string) => getComputedStyle(area).getPropertyValue(name).trim();
  return {
    room: colour("--room"),
    front: "#fbfcfb",
    frontShade: "#c3cdc9",
    edge: "#7f8f89",
    back: colour("--yes"),
    backShade: "#1f9c6f",
    backEdge: "#136349",
    tint: "#ffffff",
    tintShade: "#ffffff",
    outline: "#ffffff",
    shadow: "rgb(0 0 0 / 0.95)",
    cast: 0.8,
    weave: weaveFor(fingerprint, "#0d5a40"),
    piece,
  };
}

/** The letter folds, is cut once, and opens into forty. It draws on the nearest positioned element around it. */
export function Crowd(props: CrowdProps) {
  const { letter, fingerprint, from = "start", answers, depths, round, children } = props;
  const area = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [layout, setLayout] = useState<CrowdLayout | null>(null);
  const now = useRef(props);
  now.current = props;
  const clock = useRef<Clock>(null as never);
  clock.current ??= { time: from === "start" ? 0 : MOMENTS[from], last: 0, answeredAt: null, told: new Set(), depths: { from: depths, to: depths, at: -9 } };
  const wake = useRef(() => {});

  useLayoutEffect(() => {
    // While another screen lies over the room, there is nothing to measure.
    const measure = () => area.current?.offsetParent && setLayout(measureStage(area.current));
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(area.current!);
    // Words above that need another line move the stage without changing its size.
    for (const part of area.current!.offsetParent!.children) watch.observe(part);
    addEventListener("resize", measure);
    return () => {
      watch.disconnect();
      removeEventListener("resize", measure);
    };
  }, []);

  // New answers turn over again.
  useLayoutEffect(() => {
    clock.current.answeredAt = null;
    wake.current();
  }, [round, answers]);

  // Rows change places.
  const goal = depths.join();
  useLayoutEffect(() => {
    const { depths: moving } = clock.current;
    const part = isStill() ? 1 : ease((seconds() - moving.at) / 0.7);
    clock.current.depths = {
      from: moving.from.map((was, row) => mix(was, moving.to[row]!, part)),
      to: goal.split(",").map(Number),
      at: seconds(),
    };
    wake.current();
  }, [goal]);

  useEffect(() => {
    wake.current();
  });

  useEffect(() => {
    if (!layout) return;
    const { stage, phone } = layout;
    const element = canvas.current!;
    const room = area.current!.offsetParent as HTMLElement | null;
    if (!room) return;
    const dots = Math.min(2, devicePixelRatio || 1);
    const width = room.clientWidth;
    // On a phone the letter is taller than the crowd it becomes.
    const height = Math.max(stage.y + 60, Math.min(room.clientHeight, innerHeight));
    if (element.width !== Math.round(width * dots) || element.height !== Math.round(height * dots)) {
      element.width = Math.round(width * dots);
      element.height = Math.round(height * dots);
      element.style.width = `${width}px`;
      element.style.height = `${height}px`;
    }
    const ctx = element.getContext("2d")!;
    ctx.setTransform(dots, 0, 0, dots, 0, 0);
    const paper = paperIn(area.current!, fingerprint, letter.piece);
    const roomBox = room.getBoundingClientRect();
    const { box } = letter.sheet;
    const placed: Box = { ...box, x: box.x - roomBox.left, y: box.y - (roomBox.top + scrollY) };
    const sheet = { ...letter.sheet, box: placed };
    let frame = 0;

    const draw = () => {
      frame = 0;
      const { answers, until = "ready", hovered = -1, focused = -1, dimmed, onMoment } = now.current;
      const state = clock.current;
      const still = isStill();
      const real = seconds();
      const passed = state.last ? Math.min(0.25, real - state.last) : 0;
      const end = MOMENTS[until] + (until === "ready" ? 0.2 : 0);
      state.time = still ? end : Math.min(end, state.time + passed);
      for (const [moment, at] of ORDER) {
        if (state.time < at || state.told.has(moment)) continue;
        state.told.add(moment);
        onMoment?.(moment);
      }
      if (answers && state.time >= MOMENTS.ready) state.answeredAt ??= real;
      const answered = state.answeredAt === null ? null : still ? 99 : real - state.answeredAt;
      const moved = still ? 1 : ease((real - state.depths.at) / 0.7);
      // Just before a moment, so that a story on hold shows the end of that part and not the start of the next.
      const time = until === "ready" ? state.time : Math.min(state.time, end - 0.001);
      ctx.clearRect(0, 0, width, height);
      drawCrowd(ctx, time, {
        stage,
        sheet,
        paper,
        closeUp: phone ? 2 : 2.3,
        answers,
        answered,
        depths: state.depths.from.map((was, row) => mix(was, state.depths.to[row]!, moved)),
        hovered,
        focused,
        light: dimmed ? 0.3 : 1,
      });
      const busy = state.time < end || (answered !== null && answered < 2.4) || moved < 1;
      state.last = busy ? real : 0;
      if (busy && !still) frame = requestAnimationFrame(draw);
    };
    wake.current = () => {
      frame ||= requestAnimationFrame(draw);
    };
    wake.current();
    return () => {
      cancelAnimationFrame(frame);
      wake.current = () => {};
    };
  }, [layout, letter, fingerprint]);

  return (
    <>
      <canvas className="crowd-canvas" ref={canvas} aria-hidden="true" />
      <div className="crowd" ref={area}>
        {layout && <div className="crowd-over">{children(layout)}</div>}
      </div>
    </>
  );
}
