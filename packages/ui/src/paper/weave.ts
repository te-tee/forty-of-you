export interface WeaveStyle {
  width: number;
  height: number;
  line: string;
  /** Distance between two threads. */
  step?: number;
  alpha?: number;
}

/** A woven pattern drawn from a fingerprint. Two AIs never share one, so a swap can be seen. */
export function drawWeave(
  ctx: CanvasRenderingContext2D,
  fingerprint: string,
  { width, height, line, step = 7, alpha = 0.5 }: WeaveStyle,
): void {
  const bytes = (fingerprint.match(/[0-9a-f]{2}/g) ?? []).map((pair) => parseInt(pair, 16));
  const byte = (index: number) => (bytes[index % bytes.length] ?? 0) / 255;
  const turn = Math.PI * 2;
  const slow = 1 + Math.floor(byte(0) * 4);
  const quick = 2 + Math.floor(byte(1) * 6);
  const slowHeight = step * (0.5 + byte(2) * 1.1);
  const quickHeight = step * (0.2 + byte(3) * 0.7);
  const slowStart = byte(4) * turn;
  const quickStart = byte(5) * turn;
  const slant = (byte(6) - 0.5) * 0.5;
  const bend = (byte(7) - 0.5) * 2.6;

  ctx.save();
  ctx.strokeStyle = line;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = Math.max(0.8, step * 0.2);
  // Two sets of threads that cross.
  for (const side of [1, -1]) {
    const gap = step * (side > 0 ? 1 : 1.5 + byte(8));
    for (let y = -height * 0.2; y < height * 1.2; y += gap) {
      ctx.beginPath();
      for (let x = 0; x <= width; x += Math.max(1, width / 90)) {
        const u = (x / width) * turn;
        const v = y / height;
        const wave =
          Math.sin(u * slow + slowStart + v * bend * 6) * slowHeight +
          Math.sin(u * quick + quickStart - v * 5) * quickHeight;
        ctx.lineTo(x, y + side * wave + slant * x * side);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function newCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

/** The weave as a picture that fits one figure. */
export function weaveFor(fingerprint: string, line: string, step = 8, alpha = 0.28): HTMLCanvasElement {
  const canvas = newCanvas(300, 438);
  drawWeave(canvas.getContext("2d")!, fingerprint, { width: 300, height: 438, line, step, alpha });
  return canvas;
}
