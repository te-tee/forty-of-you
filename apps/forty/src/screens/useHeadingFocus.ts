import { useEffect, useRef } from "react";

/** Moves the keyboard to the heading of a screen that has just come up, so that nobody is left behind. */
export function useHeadingFocus<T extends HTMLElement>() {
  const heading = useRef<T>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  return heading;
}
