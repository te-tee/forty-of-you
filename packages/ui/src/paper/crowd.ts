import { drawBefore, drawChain, type Figure, type Paper } from "./figure.ts";
import { clamp, ease, mix, spring } from "./motion.ts";
import { TALL, trace } from "./shape.ts";

/** How long each part of the story takes, in seconds. */
const LASTS = { fold: 1.5, cut: 0.8, rest: 0.55, unfold: 1.25, ranks: 1.0 };
const CUT = LASTS.fold + LASTS.cut;
const CHAIN = CUT + LASTS.rest;
const CROWD = CHAIN + LASTS.unfold;

/** When each part is over. */
export const MOMENTS = {
  /** The letter is a small packet. */
  folded: LASTS.fold,
  /** One figure is cut out of it. */
  one: CUT,
  /** That figure begins to open into a chain. */
  chain: CHAIN,
  /** The chain is ten, and the other rows step back from it. */
  crowd: CROWD,
  /** All forty stand, and the answers may show. */
  ready: CROWD + LASTS.ranks,
} as const;

const COLUMNS = 10;
const ROWS = 4;

/** How each row stands: its size, how far up it is, and how much the dark has taken of it. */
const DEPTHS = [
  { size: 1, up: 0, fade: 0 },
  { size: 0.8, up: 1.0, fade: 0.2 },
  { size: 0.665, up: 1.8, fade: 0.34 },
  { size: 0.565, up: 2.46, fade: 0.46 },
] as const;

function standing(depth: number) {
  const nearest = Math.min(ROWS - 2, Math.floor(depth));
  const from = DEPTHS[nearest]!;
  const to = DEPTHS[nearest + 1]!;
  const part = depth - nearest;
  return { size: mix(from.size, to.size, part), up: mix(from.up, to.up, part), fade: mix(from.fade, to.fade, part) };
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Stage {
  /** The middle of the crowd, and where the front row stands. */
  x: number;
  y: number;
  /** The width of a figure in the front row. */
  width: number;
  /** How far apart the rows stand. */
  spread: number;
}

/** The figure cut from the letter stands this far left of the ten, in figures. */
export const YOU_STANDS = 5.66;

export const crowdHeight = (width: number, spread: number) =>
  width * TALL * (DEPTHS[3].up * spread + DEPTHS[3].size) + width * 0.12;

/** Where one figure of the ten at some depth stands, for the page's own buttons. */
export function placeOf(stage: Stage, depth: number, column: number): Box {
  const { size, up } = standing(depth);
  const width = stage.width * size;
  const height = width * TALL;
  return {
    x: stage.x + (column - COLUMNS / 2) * width,
    y: stage.y - stage.width * TALL * up * stage.spread - height,
    width,
    height,
  };
}

/** The letter as it lay on the page: where it was, and a picture of it. */
export interface Sheet {
  box: Box;
  print: HTMLCanvasElement;
  scale: number;
}

export interface Scene {
  stage: Stage;
  sheet: Sheet;
  paper: Paper;
  /** How large the first figure is while it stands alone. */
  closeUp: number;
  /** All forty, or null while nobody has answered. True is a yes. */
  answers: boolean[] | null;
  /** Seconds since the answers were let go, or null. */
  answered: number | null;
  /** The depth of each row, which may lie between two places while they move. */
  depths: number[];
  /** Which of the forty is pointed at, and which has the keyboard. */
  hovered: number;
  focused: number;
  /** 0 to 1. Less when the answers do not count. */
  light: number;
}

/** Draws the scene at one moment. Any moment can be drawn by itself, so motion can be skipped. */
export function drawCrowd(ctx: CanvasRenderingContext2D, time: number, scene: Scene): void {
  if (time < MOMENTS.folded) return drawFold(ctx, time, scene);
  if (time < MOMENTS.chain) return drawCut(ctx, time - MOMENTS.folded, scene);
  drawForty(ctx, time - MOMENTS.chain, scene);
}

const packet = ({ box }: Sheet) => ({ width: box.width / 4, height: box.height / 4 });
const figureInPacket = (sheet: Sheet) => {
  const { width, height } = packet(sheet);
  return Math.min(width, height / TALL) * 0.96;
};

// ---- the letter folds four times ----

interface Panel extends Box {
  face: "front" | "back";
  under: "front" | "back";
}

function drawFold(ctx: CanvasRenderingContext2D, time: number, scene: Scene): void {
  const { sheet, stage } = scene;
  const { width, height } = sheet.box;
  const folds = [
    { across: true, width, height, face: "front", under: "back" },
    { across: false, width: width / 2, height, face: "back", under: "front" },
    { across: true, width: width / 2, height: height / 2, face: "front", under: "back" },
    { across: false, width: width / 4, height: height / 2, face: "back", under: "front" },
  ] as const;
  const at = clamp(time / LASTS.fold) * folds.length;
  const fold = folds[Math.min(folds.length - 1, Math.floor(at))]!;
  const travelled = ease(time / LASTS.fold);
  const end = packet(sheet);
  const panel: Panel = {
    x: mix(sheet.box.x, stage.x - end.width / 2, travelled),
    y: mix(sheet.box.y, stage.y - stage.width * 1.6 - end.height / 2, travelled),
    width: fold.width,
    height: fold.height,
    face: fold.face,
    under: fold.under,
  };
  foldHalf(ctx, scene, panel, fold.across, ease(at - Math.floor(Math.min(at, folds.length - 0.001))));
}

function softShadow(ctx: CanvasRenderingContext2D, scale: number, draw: () => void) {
  ctx.save();
  ctx.shadowColor = "rgb(0 0 0 / 0.4)";
  ctx.shadowBlur = 34 * scale;
  ctx.shadowOffsetY = 14 * scale;
  draw();
  ctx.restore();
}

/** One half of the sheet stays, and the other turns over the crease. */
function foldHalf(ctx: CanvasRenderingContext2D, { paper, sheet }: Scene, panel: Panel, across: boolean, part: number) {
  const { x, y, width, height, face, under } = panel;
  const angle = part * Math.PI;
  const tilt = Math.sin(angle);
  const flat = Math.cos(angle);
  const dots = sheet.print.width / sheet.box.width;
  const piece = (at: Box, side: "front" | "back", fromX: number, fromY: number) => {
    ctx.fillStyle = side === "back" ? paper.back : paper.front;
    ctx.fillRect(at.x, at.y, at.width, at.height);
    if (side === "back") return;
    const source = [fromX * dots, fromY * dots, at.width * dots, at.height * dots] as const;
    ctx.drawImage(sheet.print, ...source, at.x, at.y, at.width, at.height);
  };
  const half = across ? { x, y, width: width / 2, height } : { x, y, width, height: height / 2 };

  softShadow(ctx, sheet.scale, () => {
    ctx.fillStyle = paper.front;
    ctx.fillRect(half.x, half.y, half.width, half.height);
  });
  piece(half, face, 0, 0);
  const crease = across ? ctx.createLinearGradient(x, 0, x + width / 2, 0) : ctx.createLinearGradient(0, y, 0, y + height / 2);
  crease.addColorStop(0.6, "rgb(16 24 32 / 0)");
  crease.addColorStop(1, `rgb(16 24 32 / ${0.14 * tilt})`);
  ctx.fillStyle = crease;
  ctx.fillRect(half.x, half.y, half.width, half.height);

  ctx.save();
  ctx.translate(x + width / 2, y + height / 2);
  if (across) {
    ctx.transform(flat, tilt * 0.1, 0, 1 + tilt * 0.05, 0, 0);
    const other = { x: 0, y: -height / 2, width: width / 2, height };
    if (flat >= 0) piece(other, face, width / 2, 0);
    else piece(other, under, 0, 0);
    ctx.fillStyle = `rgb(16 24 32 / ${0.2 * tilt})`;
    ctx.fillRect(other.x, other.y, other.width, other.height);
  } else {
    ctx.transform(1 + tilt * 0.05, 0, tilt * 0.06, flat, 0, 0);
    if (flat < 0) ctx.scale(1, -1);
    const other = { x: -width / 2, y: flat < 0 ? -height / 2 : 0, width, height: height / 2 };
    if (flat >= 0) piece(other, face, 0, height / 2);
    else piece(other, under, 0, 0);
    ctx.fillStyle = `rgb(16 24 32 / ${0.2 * tilt})`;
    ctx.fillRect(other.x, other.y, other.width, other.height);
  }
  ctx.restore();
}

// ---- one figure is cut out of the packet ----

const printed = (figure: Pick<Figure, "x" | "y" | "width">, alpha = 1): Figure => ({
  ...figure,
  open: 1,
  leansRight: false,
  turn: 0,
  arms: 0,
  lift: 0,
  fade: 0,
  printed: true,
  alpha,
});

function drawCut(ctx: CanvasRenderingContext2D, time: number, { stage, sheet, paper, closeUp }: Scene): void {
  const size = packet(sheet);
  const width = figureInPacket(sheet);
  const cutting = clamp(time / (LASTS.cut * 0.7));
  const falling = clamp((time - LASTS.cut * 0.7) / 0.55);
  const near = mix(1, closeUp, ease(time / (LASTS.cut * 0.9)));
  const down = ease(time / (LASTS.cut + LASTS.rest));
  const left = -size.width / 2;
  const top = -size.height / 2;

  ctx.save();
  ctx.translate(stage.x, mix(stage.y - stage.width * 1.6, stage.y - width * closeUp * 0.71, down));
  ctx.scale(near, near);

  const outlineHere = () => {
    ctx.translate(0, -width * 0.73);
    ctx.scale(width / 100, width / 100);
  };
  if (falling < 1) {
    ctx.save();
    ctx.translate(0, falling ** 2 * 90);
    ctx.rotate(falling * 0.25);
    ctx.globalAlpha = (1 - falling) ** 2.2;
    if (!falling) {
      softShadow(ctx, sheet.scale, () => {
        ctx.fillStyle = paper.front;
        ctx.fillRect(left, top, size.width, size.height);
      });
    } else {
      // What is left of the packet has a hole where the figure was.
      const hole = new Path2D();
      hole.rect(left, top, size.width, size.height);
      const figure = new Path2D();
      const k = width / 100;
      trace(
        {
          beginPath() {},
          moveTo: (x, y) => figure.moveTo(x * k, y * k - width * 0.73),
          bezierCurveTo: (a, b, c, d, e, f) =>
            figure.bezierCurveTo(a * k, b * k - width * 0.73, c * k, d * k - width * 0.73, e * k, f * k - width * 0.73),
          closePath: () => figure.closePath(),
        },
        0,
      );
      hole.addPath(figure);
      ctx.clip(hole, "evenodd");
    }
    ctx.fillStyle = paper.front;
    ctx.fillRect(left, top, size.width, size.height);
    ctx.globalAlpha *= 1 - clamp(time / 0.3);
    ctx.drawImage(sheet.print, 0, 0, sheet.print.width / 4, sheet.print.height / 4, left, top, size.width, size.height);
    ctx.restore();
  }
  if (falling > 0) {
    drawChain(ctx, [printed({ x: 0, y: width * 0.7, width })], paper);
  } else if (cutting > 0) {
    ctx.save();
    outlineHere();
    trace(ctx, 0);
    ctx.setLineDash([560 * ease(cutting), 560]);
    ctx.lineWidth = 1.5;
    ctx.lineCap = "round";
    ctx.strokeStyle = paper.back;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

// ---- it opens into ten, and then into forty ----

function drawForty(ctx: CanvasRenderingContext2D, time: number, scene: Scene): void {
  const { stage, sheet, paper, closeUp, answers, answered, depths, hovered, focused, light } = scene;
  const grown = ease(time / 1.0);
  const width = mix(figureInPacket(sheet) * closeUp, stage.width, grown);
  const sinceTen = time - LASTS.unfold;
  // The others unfold from your hand. You stay at the left, printed with your letter.
  const firstX = mix(stage.x + width * 0.5, stage.x - stage.width * (COLUMNS / 2), grown);
  const open = Array.from({ length: COLUMNS }, (_, column) => spring((time - 0.05 - column * 0.07) / 0.6));
  const rows = Array.from({ length: ROWS }, (_, row) => {
    const end = depths[row]!;
    return { row, depth: end * ease((sinceTen - end * 0.1) / 0.75) };
  }).sort((a, b) => b.depth - a.depth);

  const youX = mix(stage.x, stage.x - stage.width * YOU_STANDS, grown);
  const you = printed({ x: youX, y: stage.y, width }, light < 1 ? 0.6 : 1);
  drawBefore(ctx, you, paper, () => {
    for (const { row, depth } of rows) {
      const waitsBehind = depth < 0.02 && depths[row]! > 0.5 && sinceTen < 0.05;
      if (waitsBehind) continue;
      const { size, up, fade } = standing(clamp(depth, 0, ROWS - 1));
      const wide = width * size;
      const y = stage.y - stage.width * TALL * up * stage.spread;
      let x = mix(firstX, stage.x - (COLUMNS / 2) * wide, clamp(depth));
      const chain = open.map((opened, column): Figure => {
        x += wide * opened;
        const index = row * COLUMNS + column;
        const since = answered === null ? -1 : answered - column * 0.045 - depths[row]! * 0.22;
        const saysYes = answers?.[index] === true;
        return {
          x: x - (wide * opened) / 2,
          y,
          width: wide,
          open: opened,
          leansRight: column % 2 === 1,
          turn: saysYes ? ease(since / 0.55) : 0,
          arms: saysYes ? spring((since - 0.25) / 0.5) : 0,
          lift: (saysYes ? Math.sin(clamp(since / 0.65) * Math.PI) * wide * 0.14 : 0) + (hovered === index ? wide * 0.06 : 0),
          fade,
          focused: focused === index,
          alpha: light,
        };
      });
      drawChain(ctx, chain, paper);
    }
  });
}
