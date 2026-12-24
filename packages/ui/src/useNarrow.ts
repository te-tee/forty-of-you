import { useSyncExternalStore } from "react";

const narrow = () => matchMedia("(max-width: 900px)");

/** True where the page has one column. The styles use the same width. */
export function useNarrow(): boolean {
  return useSyncExternalStore(
    (changed) => {
      const query = narrow();
      query.addEventListener("change", changed);
      return () => query.removeEventListener("change", changed);
    },
    () => narrow().matches,
  );
}
