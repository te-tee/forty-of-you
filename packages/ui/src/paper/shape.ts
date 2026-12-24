/** One paper figure: half an outline in a 100 by 146 cell, measured from the middle, and mirrored. */

type Point = [number, number];
type Curve = [Point, Point, Point];

/** Hands down, reaching the next figure's hands. */
const DOWN: Curve[] = [
  [[6.5, 6], [10.5, 11], [10.5, 17.5]],
  [[10.5, 24], [8, 28.5], [5, 31]],
  [[5, 34.5], [6.5, 37.5], [11, 39]],
  [[20, 42], [33, 49], [50.4, 49.5]],
  [[50.4, 52], [50.4, 54.5], [50.4, 57]],
  [[38, 57.5], [27, 55], [18, 52]],
  [[16.5, 63], [16.5, 74], [18.5, 86]],
  [[21, 104], [23, 124], [24.5, 143]],
  [[20.5, 144.5], [15, 144.5], [11, 143]],
  [[9, 126], [5, 106], [0, 92]],
];

/** Arms up. It has the same points, so that arms can move from one to the other. */
const UP: Curve[] = [
  [[6.5, 6], [10.5, 11], [10.5, 17.5]],
  [[10.5, 24], [8, 28.5], [5, 31]],
  [[5, 34.5], [6.5, 37.5], [11, 37.5]],
  [[18, 35], [24, 19], [28, -1]],
  [[31, -2.4], [34.5, -2], [38, 0.5]],
  [[36, 22], [30, 40], [18.5, 52]],
  [[16.5, 63], [16.5, 74], [18.5, 86]],
  [[21, 104], [23, 124], [24.5, 143]],
  [[20.5, 144.5], [15, 144.5], [11, 143]],
  [[9, 126], [5, 106], [0, 92]],
];

const TOP: Point = [0, 6];
const down = [TOP, ...DOWN.flat()];
const up = [TOP, ...UP.flat()];

/** Height of a figure for its width. */
export const TALL = 1.46;

type Pen = Pick<CanvasRenderingContext2D, "beginPath" | "moveTo" | "bezierCurveTo" | "closePath">;

/** Traces the figure. `arms` is 0 with hands down and 1 with arms up. */
export function trace(pen: Pen, arms: number): void {
  const half = down.map(([x, y], index): Point => [x + (up[index]![0] - x) * arms, y + (up[index]![1] - y) * arms]);
  const mirrored = [...half].reverse().map(([x, y]): Point => [-x, y]);
  pen.beginPath();
  pen.moveTo(...half[0]!);
  for (const points of [half, mirrored]) {
    for (let at = 1; at < points.length; at += 3) {
      pen.bezierCurveTo(...points[at]!, ...points[at + 1]!, ...points[at + 2]!);
    }
  }
  pen.closePath();
}

/** The same outline as an SVG path. */
export function figurePath(arms = 0): string {
  let path = "";
  const n = (value: number) => Number(value.toFixed(2));
  trace(
    {
      beginPath() {},
      moveTo: (x, y) => (path += `M${n(x)} ${n(y)}`),
      bezierCurveTo: (...points) => (path += `C${points.map(n).join(" ")}`),
      closePath: () => (path += "Z"),
    },
    arms,
  );
  return path;
}
