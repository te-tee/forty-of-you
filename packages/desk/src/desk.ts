import type { Desk } from "./vite.ts";

declare const __DESK__: Desk;

/** Which company this build is, from the app's desk.json. */
export const desk: Desk = __DESK__;
