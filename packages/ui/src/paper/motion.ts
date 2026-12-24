import { useSyncExternalStore } from "react";

export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
export const mix = (from: number, to: number, part: number) => from + (to - from) * part;

/** Slow at both ends. */
export function ease(part: number): number {
  const t = clamp(part);
  return t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
}

/** Goes a little too far and comes back, as paper does when it opens. */
export function spring(part: number): number {
  const t = clamp(part) - 1;
  const pull = 1.4;
  return 1 + (pull + 1) * t ** 3 + pull * t ** 2;
}

export const seconds = () => performance.now() / 1000;

const lessMotion = () => matchMedia("(prefers-reduced-motion: reduce)");

/** True for someone who asked their device for less motion. Nothing then moves by itself. */
export const isStill = () => lessMotion().matches;

export function useStill(): boolean {
  return useSyncExternalStore((changed) => {
    const query = lessMotion();
    query.addEventListener("change", changed);
    return () => query.removeEventListener("change", changed);
  }, isStill);
}
