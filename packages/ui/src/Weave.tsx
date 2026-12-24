import { useEffect, useRef } from "react";
import { drawWeave } from "./paper/weave.ts";

export interface WeaveProps {
  fingerprint: string;
  /** The cloth and its thread. */
  colour: string;
  thread: string;
  /** Size of the drawing in pixels. CSS decides how large it shows. */
  size?: number;
  /** Threads across. Few for a small seal, many for a large one. */
  threads?: number;
  className?: string;
}

/** The pattern of one AI, as a square of cloth. It says nothing by itself, so it stays out of the way of a screen reader. */
export function Weave({ fingerprint, colour, thread, size = 132, threads = 9, className = "weave" }: WeaveProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current!.getContext("2d")!;
    ctx.fillStyle = colour;
    ctx.fillRect(0, 0, size, size);
    drawWeave(ctx, fingerprint, { width: size, height: size, line: thread, step: size / threads, alpha: 0.75 });
  }, [fingerprint, colour, thread, size, threads]);
  return <canvas ref={canvas} className={className} width={size} height={size} aria-hidden="true" />;
}
