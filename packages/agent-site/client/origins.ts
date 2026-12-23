import type { Origins, SiteName } from "../src/origins.ts";

declare const __SITE__: SiteName;
declare const __ORIGINS__: Origins;

/** The site this page belongs to, set when it was built. */
export const site: SiteName = __SITE__;

/** The address of each of the five sites, set when this page was built. */
export const origins: Origins = __ORIGINS__;

export type { Origins, SiteName };
