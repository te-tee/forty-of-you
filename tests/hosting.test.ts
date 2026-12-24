import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error: a plain script, shared with the local server
import { root, sites, vercelConfig } from "../scripts/hosting.mjs";

describe("hosting", () => {
  it.each(sites as string[])("%s sends the headers scripts/hosting.mjs describes", (site) => {
    const written = JSON.parse(readFileSync(`${root}apps/${site}/vercel.json`, "utf8"));
    expect(written, "Run `npm run hosting` after changing the headers.").toEqual(vercelConfig(site));
  });
});
