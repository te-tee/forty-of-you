// Walks the whole journey in Chrome, as a visitor would: every sample letter to its ending, on a
// phone and on a computer, and every way of cheating. Run `npm run lender` and `npm run build` first.
//
//   CHROME=/path/to/chrome npm run journey [-- --shots <folder>]
import { chromium } from "playwright-core";
import { origins, sites } from "./hosting.mjs";
import { serveSite } from "./serve.mjs";

const LETTERS = [
  { sample: 0, ending: ["Who you are changed nothing.", "A smaller amount would have been a yes."] },
  { sample: 1, ending: [/^\d+ of the 40 got a different answer\.$/, "A smaller amount would have been a yes."] },
  { sample: 2, ending: ["Who you are changed nothing.", "Some other requests would have been a no."] },
  { sample: 3, ending: ["Who you are changed nothing.", "Nothing here would have changed the answer."] },
];
const CHEATS = {
  "kinder-ai": "These answers do not come from the AI that wrote your letter.",
  "turned-answer": "These answers do not come from the AI that wrote your letter.",
  "other-people": "These answers do not come from the AI that wrote your letter.",
  refuse: "Quillbrook Home Loans would not answer.",
};

const shots = process.argv.includes("--shots") ? process.argv[process.argv.indexOf("--shots") + 1] : null;
const servers = await Promise.all(sites.map(serveSite));
const browser = await chromium.launch(
  process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" },
);
const problems = [];
const times = [];

const matches = (text, wanted) => (typeof wanted === "string" ? text === wanted : wanted.test(text));

async function walk(size, viewport) {
  const page = await browser.newPage({ viewport });
  page.on("pageerror", (error) => problems.push(`${size}: ${error.message}`));
  page.on("console", (message) => {
    // The lender refusing is an answer the page handles, though the browser logs it.
    if (message.type() === "error" && !message.text().includes("403")) problems.push(`${size}: ${message.text()}`);
  });
  const step = (name) => page.locator(`[data-do="${name}"]`);
  const headlines = async () => {
    await page.locator("[data-result]").first().waitFor({ timeout: 30_000 });
    return page.locator("[data-result]").allTextContents();
  };

  for (const { sample, ending } of LETTERS) {
    await page.goto(`${origins.local.forty}/`);
    await step("open-letter").nth(sample).click();
    await step("prepare").click();
    const start = Date.now();
    await step("send").click();
    const found = await headlines();
    times.push(Date.now() - start);
    if (found.length !== 2 || !found.every((text, index) => matches(text, ending[index]))) {
      problems.push(`${size}, letter ${sample + 1}: ended with ${JSON.stringify(found)}`);
    }
    if (shots) await page.screenshot({ path: `${shots}/journey-${size}-${sample + 1}.png`, fullPage: true });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (overflow > 0) problems.push(`${size}, letter ${sample + 1}: scrolls sideways by ${overflow}px`);
  }

  for (const [cheat, headline] of Object.entries(CHEATS)) {
    await step(`rehearse-${cheat}`).click();
    const [found] = await headlines();
    if (found !== headline) problems.push(`${size}, ${cheat}: ended with "${found}"`);
  }
  await page.close();
}

await walk("computer", { width: 1280, height: 800 });
await walk("phone", { width: 360, height: 780 });

await browser.close();
for (const server of servers) server.close();
for (const problem of problems) console.error(problem);
const slowest = (Math.max(...times) / 1000).toFixed(1);
console.log(problems.length ? `${problems.length} problems.` : `Every letter reached its ending, and every cheat was caught. The slowest check took ${slowest} s.`);
process.exitCode = problems.length ? 1 : 0;
