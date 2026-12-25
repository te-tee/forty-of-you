// Takes the picture that shows when someone shares the link: Kenya's forty, as the page itself draws them.
// Run it again when the design changes. Run `npm run companies` and `npm run build` first.
//
//   CHROME=/path/to/chrome npm run preview [-- <file>]
import { chromium } from "playwright-core";
import { origins, root, sites } from "./hosting.mjs";
import { serveSite } from "./serve.mjs";

const file = process.argv[2] ?? `${root}apps/forty/public/preview.jpg`;
const servers = await Promise.all(sites.map(serveSite));
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1200, height: 760 } });
await page.goto(origins.local.forty);
await page.locator('[data-letter="kenya"]').click();
await page.locator('[data-do="prepare"]:not(:disabled)').click();
await page.locator('[data-do="send"]').click();
await page.locator("[data-result]").first().waitFor();
// Every figure has turned by then. The buttons are no use in a picture, and it has no room for small words.
await page.waitForTimeout(3_500);
await page.addStyleTag({ content: ".rounds, .room-next, .room-words p, .site-header nav { visibility: hidden }" });
await page.screenshot({ path: file, type: "jpeg", quality: 86, clip: { x: 0, y: 14, width: 1200, height: 630 } });
await browser.close();
for (const server of servers) server.close();
