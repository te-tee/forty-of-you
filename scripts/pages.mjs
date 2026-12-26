// Opens every site in Chrome, phone-sized and full-sized, and fails on any console error,
// broken security policy or sideways scroll. Run `npm run build` first.
//
//   CHROME=/path/to/chrome npm run pages [-- --shots <folder>]
import { chromium } from "playwright-core";
import { origins, sites } from "./hosting.mjs";
import { serveSite } from "./serve.mjs";

const shots = process.argv.includes("--shots") ? process.argv[process.argv.indexOf("--shots") + 1] : null;
const servers = await Promise.all(sites.map(serveSite));
const browser = await chromium.launch(
  process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" },
);
const problems = [];

/** Every site's first page, and the three pages of Forty of You that open by a link of their own. */
const PAGES = [...sites.map((site) => ({ site, path: "/" })), { site: "forty", path: "/#check" }, { site: "forty", path: "/#real-letter" }, { site: "forty", path: "/#ai-test" }];

const look = async ({ site, path }) => {
  for (const [size, viewport] of Object.entries({
    phone: { width: 360, height: 780 },
    computer: { width: 1280, height: 800 },
  })) {
    const page = await browser.newPage({ viewport });
    page.on("console", (message) => {
      if (message.type() === "error") problems.push(`${site} ${size}: ${message.text()}`);
    });
    page.on("pageerror", (error) => problems.push(`${site} ${size}: ${error.message}`));
    await page.goto(`${origins.local[site]}${path}`);
    await page.locator(".agent-status", { hasNotText: "Connecting" }).waitFor();
    const status = await page.locator(".agent-status").textContent();
    if (status.includes("could not load")) problems.push(`${site} ${size}: ${status}`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (overflow > 0) problems.push(`${site} ${size}: scrolls sideways by ${overflow}px`);
    if (shots) await page.screenshot({ path: `${shots}/${site}${path.replace(/\W+/g, "-")}${size}.png`, fullPage: true });
    await page.close();
  }
};
await Promise.all(PAGES.map(look));

await browser.close();
for (const server of servers) server.close();
for (const problem of problems) console.error(problem);
console.log(problems.length ? `${problems.length} problems.` : `${PAGES.length} pages of ${sites.length} sites are clean on phone and computer.`);
process.exitCode = problems.length ? 1 : 0;
