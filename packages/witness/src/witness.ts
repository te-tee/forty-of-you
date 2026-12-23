import type { Witness } from "./vite.ts";

declare const __WITNESS__: Witness;

/** Which witness this build is, from the app's witness.json. */
export const witness: Witness = __WITNESS__;
