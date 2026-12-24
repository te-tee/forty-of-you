import type { LetterPrint } from "@forty/ui";
import { newCanvas } from "@forty/ui";

let last: LetterPrint | null = null;

/** The letter that just left the page. The room folds this picture of it. */
export function keepPrint(print: LetterPrint): void {
  last = print;
}

export function lastPrint(): LetterPrint {
  return (last ??= {
    sheet: { box: { x: innerWidth / 2 - 220, y: 90, width: 440, height: 560 }, print: newCanvas(440, 560), scale: 1 },
    piece: newCanvas(100, 146),
  });
}
