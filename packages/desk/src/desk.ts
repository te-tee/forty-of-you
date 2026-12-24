import type { Desk } from "./vite.ts";

declare const __DESK__: Desk;
declare const __REPORT__: Record<string, Record<string, number>>;

/** Which company this build is, from the app's desk.json. */
export const desk: Desk = __DESK__;

/** How often each AI said yes when it was asked again about people it had refused. */
export const asked = Object.entries(desk.again.report).map(([name, [part, refused, changed]]) => ({
  name,
  refused: __REPORT__[part!]![refused!]!,
  changed: __REPORT__[part!]![changed!]!,
}));
