import { clamp, ease, isStill, newCanvas, seconds, spring, trace, weaveFor } from "@forty/ui";
import { useEffect, useRef } from "react";

/**
 * How the two halves of the figure stand:
 *
 * - `one`: only the half that other sites keep
 * - `fits`: the half that came with the answers completes it
 * - `apart`: it is the same pattern, but it does not close
 * - `other`: it is another pattern, so another AI
 */
export type HalvesState = "one" | "fits" | "apart" | "other";

const WIDTH = 780;
const HEIGHT = 960;
const SCALE = 5.7;

/** Where the figure is cut in two, as a wavy line down its middle. `side` is -1 for the left half. */
function clipHalf(ctx: CanvasRenderingContext2D, side: number): void {
  const wave = (y: number) => Math.sin(y * 0.23) * 3.6;
  ctx.beginPath();
  ctx.moveTo(side * 60, -10);
  ctx.lineTo(0, -10);
  for (let y = -10; y < 152; y += 4) ctx.quadraticCurveTo(wave(y), y + 2, wave(y + 4), y + 4);
  ctx.lineTo(side * 60, 152);
  ctx.closePath();
  ctx.clip();
}

function drawHalf(side: number, cloth: string, weave: HTMLCanvasElement): HTMLCanvasElement {
  const canvas = newCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext("2d")!;
  ctx.translate(WIDTH / 2, 60);
  ctx.scale(SCALE, SCALE);
  clipHalf(ctx, side);
  trace(ctx, 1);
  ctx.clip();
  ctx.fillStyle = cloth;
  ctx.fillRect(-60, -10, 120, 170);
  ctx.drawImage(weave, -52, -3, 104, 152);
  const light = ctx.createLinearGradient(-40, 0, 40, 140);
  light.addColorStop(0, "rgb(255 255 255 / 0.14)");
  light.addColorStop(1, "rgb(0 0 0 / 0.16)");
  ctx.fillStyle = light;
  ctx.fillRect(-60, -10, 120, 170);
  return canvas;
}

/** How far each half is from the middle, some seconds after they start to move. */
function gapAt(state: HalvesState, time: number): number {
  if (state === "one") return 74;
  if (state === "fits") return 110 * (1 - ease(time / 1.05));
  const shake = clamp((time - 0.5) / 0.5);
  return 30 + 90 * (1 - spring(time / 0.8)) + Math.sin(shake * 9.4) * 12 * (1 - shake);
}

export interface HalvesProps {
  /** The fingerprint other sites keep. */
  fingerprint: string;
  state: HalvesState;
}

/** The proof as one figure in two halves. The sentence beside it says the same in words. */
export function Halves({ fingerprint, state }: HalvesProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current!.getContext("2d")!;
    const green = getComputedStyle(canvas.current!).getPropertyValue("--green").trim();
    const kept = drawHalf(-1, green, weaveFor(fingerprint, "#a9dcc6", 7, 0.75));
    const other = [...fingerprint].reverse().join("");
    const came =
      state === "other"
        ? drawHalf(1, "#75827d", weaveFor(other, "#e4eae7", 11, 0.8))
        : drawHalf(1, green, weaveFor(fingerprint, "#a9dcc6", 7, 0.75));
    const start = seconds();
    let frame = 0;
    const draw = () => {
      const time = isStill() ? 9 : seconds() - start;
      const gap = gapAt(state, time);
      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      ctx.globalAlpha = 1;
      ctx.shadowColor = "rgb(15 26 24 / 0.26)";
      ctx.shadowBlur = 30;
      ctx.shadowOffsetY = 14;
      ctx.drawImage(kept, -gap, 0);
      if (state === "one") {
        ctx.shadowColor = "transparent";
        ctx.globalAlpha = 0.22;
      }
      ctx.drawImage(came, gap, 0);
      if (time < 1.4) frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [fingerprint, state]);
  return <canvas className="halves" ref={canvas} width={WIDTH} height={HEIGHT} aria-hidden="true" />;
}
