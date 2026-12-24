import { TALL } from "./shape.ts";
import { newCanvas } from "./weave.ts";

/** A picture of a letter on the page, so that the letter itself can be folded. */
export function printOf(letter: HTMLElement, scale: number): HTMLCanvasElement {
  const box = letter.getBoundingClientRect();
  const canvas = newCanvas(box.width * scale, box.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  ctx.fillStyle = getComputedStyle(letter).backgroundColor;
  ctx.fillRect(0, 0, box.width, box.height);

  for (const line of letter.querySelectorAll("dt, dd")) {
    const { left, bottom, width } = line.getBoundingClientRect();
    ctx.fillStyle = getComputedStyle(line).borderBottomColor;
    ctx.fillRect(left - box.left, bottom - box.top - 1, width + 1, 1);
  }

  const range = document.createRange();
  const texts = document.createTreeWalker(letter, NodeFilter.SHOW_TEXT);
  for (let node = texts.nextNode() as Text | null; node; node = texts.nextNode() as Text | null) {
    if (node.data.trim()) printText(ctx, node, range, box);
  }
  return canvas;
}

/** Puts one text where the page has it, line by line. */
function printText(ctx: CanvasRenderingContext2D, node: Text, range: Range, box: DOMRect): void {
  const style = getComputedStyle(node.parentElement!);
  const size = parseFloat(style.fontSize);
  ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  ctx.letterSpacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
  ctx.fillStyle = style.color;

  let line = "";
  let left = 0;
  let top: number | null = null;
  let bottom = 0;
  const put = () => {
    if (line.trim() && top !== null) ctx.fillText(line, left, (top + bottom) / 2 + size * 0.345);
  };
  for (let at = 0; at < node.data.length; at += 1) {
    range.setStart(node, at);
    range.setEnd(node, at + 1);
    const place = range.getClientRects()[0];
    if (!place?.width) {
      if (line) line += " ";
      continue;
    }
    const y = place.top - box.top;
    if (top === null || Math.abs(y - top) > 4) {
      put();
      line = "";
      top = y;
      left = place.left - box.left;
    }
    bottom = place.bottom - box.top;
    line += node.data[at];
  }
  put();
}

/** The piece of the letter that the first figure is cut from: its small print, and the answer on the chest. */
export function pieceOf(letter: HTMLElement, answer: string): HTMLCanvasElement {
  const scale = 4;
  const height = 100 * TALL;
  const canvas = newCanvas(100 * scale, height * scale);
  const ctx = canvas.getContext("2d")!;
  const { color, fontFamily } = getComputedStyle(letter);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.font = `500 4.4px ${fontFamily}`;
  ctx.globalAlpha = 0.5;
  const words = letter.innerText.trim().split(/\s+/);
  let next = 0;
  for (let y = 8; y < height; y += 6.4) {
    if (y > 46 && y < 66) continue;
    for (let x = 2 - ((next * 7) % 9); x < 100; ) {
      const word = words[next++ % words.length]!;
      ctx.fillText(word, x, y);
      x += ctx.measureText(`${word} `).width;
    }
  }
  ctx.globalAlpha = 1;
  ctx.font = `700 21px ${fontFamily}`;
  ctx.textAlign = "center";
  ctx.fillText(`${answer}.`, 50, 62);
  return canvas;
}
