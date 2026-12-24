import { useEffect, useRef } from "react";

/** True when what had the keyboard is gone from the page, as a pressed button is when its screen makes way. */
function focusIsLost(): boolean {
  // On a page that has just opened nothing is lost yet, and the keyboard starts at the top.
  if (navigator.userActivation?.hasBeenActive === false) return false;
  const { activeElement: active, body } = document;
  return !active || active === body || !active.getClientRects().length;
}

/**
 * Where the keyboard goes when a screen has just come up or changed, so that nobody is left behind. Someone who is
 * still typing to the guide, or is in the proof panel, stays where they are.
 */
export function useLandingFocus<T extends HTMLElement>(...changes: unknown[]) {
  const landing = useRef<T>(null);
  useEffect(() => {
    if (focusIsLost()) landing.current?.focus({ preventScroll: true });
  }, changes);
  return landing;
}
