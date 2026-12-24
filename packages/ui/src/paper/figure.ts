import { clamp, mix } from "./motion.ts";
import { TALL, trace } from "./shape.ts";
import { newCanvas } from "./weave.ts";

/** The colours and pictures the paper is made of. */
export interface Paper {
  /** What far figures fade into. */
  room: string;
  front: string;
  frontShade: string;
  edge: string;
  /** The other side of the sheet, which shows on a yes. */
  back: string;
  backShade: string;
  backEdge: string;
  /** A soft colour for a figure that wonders something. */
  tint: string;
  tintShade: string;
  outline: string;
  shadow: string;
  /** How strong the shadows on the ground are, 0 to 1. */
  cast: number;
  weave: HTMLCanvasElement;
  /** The piece of the letter the first figure is cut from. */
  piece?: HTMLCanvasElement;
}

export interface Figure {
  /** The middle of the figure, and where its feet stand. */
  x: number;
  y: number;
  width: number;
  /** 0 folded shut, 1 flat. */
  open: number;
  /** Which way this panel of the chain leans while it unfolds. */
  leansRight: boolean;
  /** 0 the front of the sheet, 1 the back. */
  turn: number;
  /** 0 hands down, 1 arms up. */
  arms: number;
  lift: number;
  /** 0 near, 1 gone into the dark. */
  fade: number;
  alpha?: number;
  tint?: number;
  printed?: boolean;
  focused?: boolean;
}

const FEET = 143;
/** How far a folded panel slopes from hand to hand. */
const SLOPE = 0.2;

const rgb = (hex: string) => hex.match(/[0-9a-f]{2}/gi)!.map((pair) => parseInt(pair, 16));
function blend(from: string, to: string, part: number): string {
  const end = rgb(to);
  return `#${rgb(from)
    .map((value, index) => Math.round(mix(value, end[index]!, clamp(part))).toString(16).padStart(2, "0"))
    .join("")}`;
}

// A soft shadow is slow to draw, so each pose is drawn once and kept.
const shadows = new Map<string, HTMLCanvasElement>();
const SHADOW = { width: 420, height: 520, scale: 2.6, x: 210, y: 60 };

function shadowOf(arms: number, colour: string): HTMLCanvasElement {
  const pose = Math.round(clamp(arms) * 5);
  const key = `${pose} ${colour}`;
  const kept = shadows.get(key);
  if (kept) return kept;
  const canvas = newCanvas(SHADOW.width, SHADOW.height);
  const ctx = canvas.getContext("2d")!;
  // The figure itself is drawn far outside, so only its shadow lands here.
  const away = 2000;
  ctx.shadowColor = colour;
  ctx.shadowBlur = 26;
  ctx.shadowOffsetX = away;
  ctx.translate(SHADOW.x - away, SHADOW.y);
  ctx.scale(SHADOW.scale, SHADOW.scale);
  trace(ctx, pose / 5);
  ctx.fill();
  shadows.set(key, canvas);
  return canvas;
}

const facing = (turn: number) => Math.cos(turn * Math.PI);
const seenWidth = ({ turn, open }: Figure) => Math.max(0.02, Math.abs(facing(turn))) * open;

/** The shadow on the ground, falling back and to the right. */
function drawShadow(ctx: CanvasRenderingContext2D, figure: Figure, paper: Paper): void {
  const { x, y, width, lift, fade, arms, alpha = 1 } = figure;
  const k = width / 100;
  ctx.save();
  ctx.globalAlpha = alpha * (1 - fade * 0.7) * (1 - clamp(lift / 60) * 0.5) * paper.cast;
  ctx.translate(x + lift * 0.4, y + 1.5 * k);
  ctx.transform(k * seenWidth(figure), 0, -0.62 * k, 0.34 * k, 0, 0);
  ctx.translate(0, -FEET);
  const { scale } = SHADOW;
  ctx.drawImage(
    shadowOf(arms, paper.shadow),
    -SHADOW.x / scale,
    -SHADOW.y / scale,
    SHADOW.width / scale,
    SHADOW.height / scale,
  );
  ctx.restore();
}

function drawBody(ctx: CanvasRenderingContext2D, figure: Figure, paper: Paper): void {
  const { x, y, width, open, leansRight, turn, arms, lift, fade, alpha = 1, tint = 0, printed, focused } = figure;
  const k = width / 100;
  const isBack = facing(turn) < 0;
  const wide = seenWidth(figure);
  const flatness = 1 - Math.abs(turn - Math.round(turn)) * 2;
  const slope = printed || turn > 0.5 ? 0 : (leansRight ? -1 : 1) * SLOPE * flatness * (1 - 0.325 * open);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y - lift);
  ctx.transform(k * wide, slope * k * wide, 0, k, 0, 0);
  ctx.translate(0, -FEET);

  // The thickness of the sheet.
  ctx.save();
  ctx.translate(0.9 / Math.max(0.3, wide), 1.1);
  trace(ctx, arms);
  ctx.fillStyle = blend(isBack ? paper.backEdge : paper.edge, paper.room, fade);
  ctx.fill();
  ctx.restore();

  const light = isBack ? paper.back : blend(paper.front, paper.tint, tint);
  const dark = isBack ? paper.backShade : blend(paper.frontShade, paper.tintShade, tint);
  const shine = ctx.createLinearGradient(-50, 0, 50, 0);
  shine.addColorStop(0, blend(leansRight ? dark : light, paper.room, fade));
  shine.addColorStop(1, blend(leansRight ? blend(dark, light, 0.55) : blend(light, dark, 0.5), paper.room, fade));
  trace(ctx, arms);
  ctx.fillStyle = shine;
  ctx.fill();

  const pattern = isBack ? (fade < 0.2 ? paper.weave : null) : printed ? paper.piece : null;
  if (pattern) {
    ctx.save();
    ctx.clip();
    if (isBack) ctx.globalAlpha *= (1 - fade * 5) * 0.9;
    ctx.drawImage(pattern, isBack ? -52 : -50, 0, isBack ? 104 : 100, 100 * TALL);
    ctx.restore();
  }

  const turnedAway = (1 - open) * 0.32 + (1 - Math.abs(facing(turn))) * 0.22;
  if (turnedAway > 0.01) {
    trace(ctx, arms);
    ctx.fillStyle = `rgb(16 24 32 / ${turnedAway})`;
    ctx.fill();
  }
  if (focused) {
    trace(ctx, arms);
    ctx.lineWidth = 2.4 / k;
    ctx.lineJoin = "round";
    ctx.strokeStyle = paper.outline;
    ctx.stroke();
  }
  ctx.restore();
}

/** Draws one figure that stands before a chain: its shadow goes under the others, and `draw` puts them in between. */
export function drawBefore(ctx: CanvasRenderingContext2D, figure: Figure, paper: Paper, draw: () => void): void {
  drawShadow(ctx, figure, paper);
  draw();
  drawBody(ctx, figure, paper);
}

/** Draws a chain. All its shadows come first, so that none falls on a figure. */
export function drawChain(ctx: CanvasRenderingContext2D, figures: Figure[], paper: Paper): void {
  const seen = figures.filter(({ open }) => open > 0.02);
  for (const figure of seen) drawShadow(ctx, figure, paper);
  for (const figure of seen) drawBody(ctx, figure, paper);
}
