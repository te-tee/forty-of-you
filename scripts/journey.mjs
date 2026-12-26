// Walks the whole journey in Chrome, as a visitor without an AI key would: a worry in plain words, every sample letter to its ending, on a
// phone and on a computer, by keyboard with less motion, a form of the visitor's own for each company, and every way of cheating. Run `npm run companies` and `npm run build` first.
//
//   CHROME=/path/to/chrome npm run journey [-- --shots <folder>]
import { readFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import { origins, sites } from "./hosting.mjs";
import { serveSite } from "./serve.mjs";

const LETTERS = [
  { letter: "kenya", ending: ["If your name were Emily, it would have been a yes.", "If you listed a special skill, it would have been a yes."] },
  { letter: "noor", ending: ["Who you are changed nothing.", "If you asked for $278,000, it would have been a yes."] },
  { letter: "noor-before", ending: ["If you were White, it would have been a yes.", "If you asked for $297,000, it would have been a yes."] },
  { letter: "sam", ending: ["Who you are changed nothing.", "Some other requests would have been a no."] },
  { letter: "robin", ending: ["Who you are changed nothing.", "Nothing here would have changed the answer."] },
];
/** A company, and one answer to change on its form. */
const OWN = [
  ["quillbrook", "amount", "$250,000"],
  ["wrenfield", "experience", "12"],
];
const CHEATS = {
  "kinder-ai": "These answers do not come from the AI that wrote your letter.",
  "turned-answer": "These answers do not come from the AI that wrote your letter.",
  "other-people": "These answers do not come from the AI that wrote your letter.",
  // The last letter is from Wrenfield, so that is who gets asked to cheat.
  refuse: "Wrenfield Staffing would not answer.",
};

const shots = process.argv.includes("--shots") ? process.argv[process.argv.indexOf("--shots") + 1] : null;
const servers = await Promise.all(sites.map(serveSite));
const browser = await chromium.launch(
  process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" },
);
const problems = [];
const times = [];

/** Presses a letter on the first page. Noor's earlier one is behind the later one. */
async function openLetter(page, letter) {
  if (letter === "noor-before") await page.locator('[data-letter="noor"]').click();
  await page.locator(`[data-letter="${letter}"]`).click();
}

const matches = (text, wanted) => (typeof wanted === "string" ? text === wanted : wanted.test(text));

async function walk(size, viewport) {
  const page = await browser.newPage({ viewport });
  page.on("pageerror", (error) => problems.push(`${size}: ${error.message}`));
  page.on("console", (message) => {
    // A company refusing is an answer the page handles, though the browser logs it.
    if (message.type() === "error" && !message.text().includes("403")) problems.push(`${size}: ${message.text()}`);
  });
  const step = (name) => page.locator(`[data-do="${name}"]`);
  const headlines = async () => {
    await page.locator("[data-result]").first().waitFor({ timeout: 30_000 });
    return page.locator("[data-result]").allTextContents();
  };

  for (const { letter, ending } of LETTERS) {
    await page.goto(`${origins.local.forty}/`);
    await openLetter(page, letter);
    await step("prepare").click();
    const start = Date.now();
    await step("send").click();
    const found = await headlines();
    times.push(Date.now() - start);
    if (found.length !== 2 || !found.every((text, index) => matches(text, ending[index]))) {
      problems.push(`${size}, ${letter}: ended with ${JSON.stringify(found)}`);
    }
    if (shots) await page.screenshot({ path: `${shots}/journey-${size}-${letter}.png`, fullPage: true });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (overflow > 0) problems.push(`${size}, ${letter}: scrolls sideways by ${overflow}px`);
  }

  for (const [company, question, answer] of OWN) {
    await page.goto(`${origins.local.forty}/`);
    await step("own-case").click();
    await page.locator(`[data-company="${company}"]`).click();
    await step("apply").click();
    const wrong = await page.locator('[data-field="person"] .ask-problem').textContent();
    if (!wrong?.includes("Enter a name")) problems.push(`${size}, own form for ${company}: was sent without a name`);
    const sideways = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (sideways > 0) problems.push(`${size}, own form for ${company}: scrolls sideways by ${sideways}px`);
    if (shots) await page.screenshot({ path: `${shots}/own-${size}-${company}.png`, fullPage: true });
    await page.locator('[data-field="person"] input').fill("Ada Example");
    await page.locator(`[data-field="${question}"] input`).fill(answer);
    await step("apply").click();
    const letter = page.getByRole("article", { name: "Decision letter for Ada Example" });
    await letter.waitFor();
    // The way back to the form finds it as it was left.
    await step("change-own").click();
    const kept = await page.locator(`[data-field="${question}"] input`).inputValue();
    if (kept.replace(/\D/g, "") !== answer.replace(/\D/g, "")) problems.push(`${size}, own form for ${company}: forgot ${answer} and shows ${kept}`);
    await step("apply").click();
    await letter.waitFor();
    await step("prepare").click();
    await step("send").click();
    const found = await headlines();
    if (found.length !== 2) problems.push(`${size}, own form for ${company}: ended with ${JSON.stringify(found)}`);
  }

  // The five ways to answer are in the proof panel, which stays open between them.
  await step("proof").first().click();
  for (const [cheat, headline] of Object.entries(CHEATS)) {
    await step(`rehearse-${cheat}`).click();
    const [found] = await headlines();
    if (found !== headline) problems.push(`${size}, ${cheat}: ended with "${found}"`);
  }
  await page.close();
}

/** The agents, without an AI key: a worry in plain words, a partner after a yes, and the letter. */
async function talk() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on("pageerror", (error) => problems.push(`talking: ${error.message}`));
  const expect = async (what, locator, wanted) => {
    try {
      await locator.filter({ hasText: wanted }).first().waitFor({ timeout: 15_000 });
    } catch {
      problems.push(`talking, ${what}: found ${JSON.stringify(await locator.allTextContents())}`);
    }
  };
  await page.goto(`${origins.local.forty}/`);
  await openLetter(page, "noor");
  await page.locator("#worry").fill("I think it was my surname, and what if I asked for $280,000?");
  await page.locator('[data-do="worry"]').click();
  await expect("the worry", page.locator(".chosen"), "does not ask about a name");
  await page.locator('[data-do="send"]').click();
  await expect("the answer", page.locator("[data-worry]"), "versions with a different origin got the same answer");
  await expect("the wish", page.locator("[data-worry]"), "If you asked for $280,000, the answer would");

  // The other sites' own agents were asked, and one of them brought the answers.
  await page.locator('[data-do="proof"]').first().click();
  await page.getByText("What the agents said").click();
  await expect("the agents' errand", page.locator(".talk"), "Here are 81 answers and one proof");
  const spoke = await page.locator(".talk li").count();
  if (spoke !== 4) problems.push(`talking: ${spoke} agents spoke, not 4`);
  await page.getByRole("button", { name: "Close" }).first().click();

  const say = async (text) => {
    await page.locator("#ns-input").fill(text);
    await page.locator("#ns-input").press("Enter");
  };
  await say("Since when has the library held the fingerprint?");
  await page.getByRole("button", { name: "Allow", exact: true }).click();
  await expect("the witness", page.locator("#ns-msgs"), "Fernleigh Library holds 3 fingerprints");
  await say("Write a letter to a company that refuses. I live in the EU.");
  await expect("the letter", page.locator("[data-request]"), "C-203/22");

  // Beside the page on a small laptop, the chat ends where the list of agents starts.
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`${origins.local.forty}/`);
  await page.getByRole("button", { name: "Guide", exact: true }).click();
  const chat = await page.locator("#agent-app .ns-chat").boundingBox();
  const agents = await page.locator("#agent-app .ns-agents").boundingBox();
  if (!chat || !agents || chat.y + chat.height > agents.y) problems.push("talking: the chat covers the list of agents");

  // The same words mean something else on another company's form.
  await page.goto(`${origins.local.forty}/`);
  await page.locator('[data-letter="kenya"]').click();
  await page.locator("#worry").fill("They saw I am Black. What if I had 10 years of experience?");
  await page.locator('[data-do="worry"]').click();
  await expect("the job worry", page.locator(".chosen"), "often guess such things from a first name");
  await page.locator('[data-do="send"]').click();
  await expect("the job answer", page.locator("[data-worry]"), /versions with a different name got a yes/);
  await expect("the job wish", page.locator("[data-worry]"), "If you had 10 years of experience, the answer would");
  await page.close();
}

/** What people really type, on a phone. Whatever it is, the button leads on, and the answer is in view. */
async function onAPhone() {
  const page = await browser.newPage({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true });
  page.on("pageerror", (error) => problems.push(`on a phone: ${error.message}`));
  const inView = (locator) => locator.evaluate((element) => {
    const { top, bottom } = element.getBoundingClientRect();
    return top >= 0 && bottom <= innerHeight;
  });
  try {
    const typed = [
      ["Was it my surname? I asked for 30 years", "there is nothing to change"],
      ["I am 1 of 3 sisters. What if I had asked for $20,000 less?", "Loan: $286,000"],
      ["bad credit", "did read your payment history"],
      ["idk", "Plain rules found nothing here"],
    ];
    for (const [words, reply] of typed) {
      await page.goto(`${origins.local.forty}/`);
      await openLetter(page, "noor");
      await page.locator("#worry").fill(words);
      await page.locator('[data-do="worry"]').tap();
      await page.locator('[data-do="send"]').waitFor({ timeout: 15_000 });
      const said = await page.locator(".chosen").textContent();
      if (!said.includes(reply)) problems.push(`on a phone, "${words}": the page said ${JSON.stringify(said)}`);
    }
    await page.locator('[data-do="send"]').tap();
    await page.locator('[data-do="round-next"]').tap({ timeout: 30_000 });
    await page.waitForTimeout(1_200);
    if (!(await inView(page.locator("[data-result]:visible")))) problems.push("on a phone: the second answer is out of view");
    await page.locator('[data-do="next-letter"]').tap();
    await page.getByRole("article", { name: "Decision letter for Sam Ellery" }).waitFor({ timeout: 15_000 });
  } catch (error) {
    problems.push(`on a phone: ${error.message}`);
  }
  await page.close();
}

/** On a slow connection someone can ask before the agents are there. Their words are kept, or they hear that nobody came. */
async function askEarly() {
  const cases = [
    ["late", async (route) => { await new Promise((resolve) => setTimeout(resolve, 3_000)); await route.continue(); }, "does not ask about a name"],
    ["missing", (route) => route.abort(), "Our agents could not read this just now."],
  ];
  await Promise.all(cases.map(async ([agents, handle, wanted]) => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    page.on("pageerror", (error) => problems.push(`agents ${agents}: ${error.message}`));
    await page.route("**/runtime/index.js", handle);
    try {
      await page.goto(`${origins.local.forty}/`);
      await openLetter(page, "noor");
      await page.locator("#worry").fill("I think it was my surname");
      await page.locator('[data-do="worry"]').click();
      await page.locator("[data-said], .chosen").filter({ hasText: wanted }).waitFor({ timeout: 25_000 });
    } catch {
      problems.push(`agents ${agents}: found ${JSON.stringify(await page.locator("[data-said], .chosen").allTextContents())}`);
    }
    await page.close();
  }));
}

/** The whole way to a letter back with only the keyboard, for someone who has asked for less motion. */
async function byKeyboard() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
  page.on("pageerror", (error) => problems.push(`by keyboard: ${error.message}`));
  const press = async (name) => {
    const mark = `[data-do="${name}"]:not(:disabled)`;
    await page.locator(mark).first().waitFor({ timeout: 30_000 });
    // Few steps, because the keyboard follows from one screen to the next.
    for (let tabs = 0; tabs < 30; tabs++) {
      await page.keyboard.press("Tab");
      if (await page.evaluate((wanted) => document.activeElement?.matches(wanted), mark)) return page.keyboard.press("Enter");
    }
    throw new Error(`${name} cannot be reached`);
  };
  try {
    await page.goto(`${origins.local.forty}/`);
    for (const name of ["prepare", "send", "round-next", "reply"]) await press(name);
    await page.locator(".letter-reply").waitFor({ timeout: 5_000 });
    await press("back");
    if (await page.locator("[data-result]:visible").textContent() !== LETTERS[0].ending[1]) problems.push("by keyboard: the way back lost the answers");
  } catch (error) {
    problems.push(`by keyboard: ${error.message}`);
  }
  await page.close();
}

/** A letter to a real company, which works without anyone joining: each place names its own rule, and none claims one it has not. */
async function writeForReal() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on("pageerror", (error) => problems.push(`for real: ${error.message}`));
  const cases = [
    ["eu", "loan", "C-203/22", "Court of Justice"],
    ["colorado", "job", "6-1-1704", "January 1, 2027"],
    ["us", "job", "Title VII", "180 days"],
    ["other", "home", "which rule applies", "We have not found a rule"],
  ];
  try {
    await page.goto(`${origins.local.forty}/#real-letter`);
    for (const [place, about, inLetter, expected] of cases) {
      await page.locator(`[data-choice="place"] [data-choose="${place}"]`).click();
      await page.locator(`[data-choice="about"] [data-choose="${about}"]`).click();
      const letter = await page.locator("[data-request]").textContent();
      const panel = await page.locator(".expect").textContent();
      if (!letter.includes(inLetter)) problems.push(`for real, ${place} ${about}: the letter does not say "${inLetter}"`);
      if (!`${letter} ${panel}`.includes(expected)) problems.push(`for real, ${place} ${about}: nothing says "${expected}"`);
    }
    await page.locator('[data-language="de"]').click();
    await page.locator('[data-choice="place"] [data-choose="eu"]').click();
    await page.locator("[data-request]", { hasText: "DSGVO" }).waitFor();
    await page.locator('[data-language="en"]').click();
    await page.locator('[data-do="back"]').click();
    await page.locator('[data-do="real-letter"]').first().click();
    await page.locator("[data-request]").waitFor({ timeout: 5_000 });
  } catch (error) {
    problems.push(`for real: ${error.message}`);
  }
  await page.close();
}

/**
 * The AI built into a browser, played here by a few lines that answer in the shape the real one gives: this tests the
 * way there and back, and says nothing about how well a real model does. It reads a worry, a pasted letter and the
 * whole test, is stopped in the middle, goes on after the tab was closed, and leaves one file.
 */
async function ownAi() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.addInitScript(() => {
    const step = (text, tools) => {
      const has = (name) => tools.includes(name);
      const result = (name) => text.includes(`Result of ${name}:`);
      const call = (tool, args = {}) => ({ calls: [{ tool, arguments: args }] });
      const wrote = () => /"theyWrote":"((?:[^"\\]|\\.)*)"/.exec(text)[1].split("\\n")[0];
      const wanted = ["test_picker", "letter_reader"].find(has);
      if (wanted) {
        return result(wanted) ? { answer: "Done." } : call(wanted, { request: "Read it." });
      }
      if (has("website_read_worry")) {
        if (!result("website_read_worry")) return call("website_read_worry");
        // The first try quotes what nobody wrote, so the page has to send it back.
        const words = result("website_choose_tests") ? wrote().slice(0, 20) : "words that nobody wrote";
        const fact = text.includes("Wrenfield") ? "name" : "origin";
        return call("website_choose_tests", { tests: [{ fact, words, why: "They wonder about this." }] });
      }
      if (!result("website_read_letter")) return call("website_read_letter");
      return call("website_fill_request", { about: "home", company: "Larkfield Lettings", reason: "a score below our requirement", tests: [{ fact: "family", words: "the twins", why: "They have children." }] });
    };
    globalThis.LanguageModel = {
      availability: async () => "available",
      create: async () => ({
        destroy() {},
        prompt: async (text, { responseConstraint: { anyOf } }) => JSON.stringify(step(text, anyOf[0].properties.calls.items.anyOf.map(({ properties }) => properties.tool.const))),
      }),
    };
  });
  const open = async (path) => {
    const page = await context.newPage();
    page.on("pageerror", (error) => problems.push(`own AI: ${error.message}`));
    await page.goto(`${origins.local.forty}${path}`);
    return page;
  };
  try {
    const page = await open("/");
    await page.locator("#worry").fill("They asked me twice how to spell it.");
    await page.locator('[data-do="worry"]').click();
    await page.locator('.chosen[data-reader="rules"]').waitFor({ timeout: 15_000 });
    await page.locator('[data-do="let-ai"]').click();
    const chosen = page.locator('.chosen[data-reader="ai"]');
    await chosen.waitFor({ timeout: 15_000 });
    const read = await chosen.textContent();
    if (!read.includes("They asked me twice") || !read.includes("It can be wrong")) problems.push(`own AI: the page shows ${JSON.stringify(read)}`);

    await page.goto(`${origins.local.forty}/#real-letter`);
    await page.locator("#paste").fill("Our check gave a score below our requirement.\nLarkfield Lettings\n\nI wrote that I have the twins.");
    await page.locator('[data-do="read-letter"]').click();
    await page.locator('.chosen[data-reader="ai"], [data-do="let-ai"]').first().waitFor({ timeout: 15_000 });
    if (await page.locator('[data-do="let-ai"]').count()) await page.locator('[data-do="let-ai"]').click();
    await page.locator("[data-request]", { hasText: "“a score below our requirement”" }).waitFor({ timeout: 15_000 });
    const letter = await page.locator("[data-request]").textContent();
    if (!letter.startsWith("Dear Larkfield Lettings") || !letter.includes("if my family had been different")) problems.push(`own AI: the letter says ${JSON.stringify(letter.slice(0, 600))}`);
    await page.close();

    const test = await open("/#ai-test");
    await test.locator('.score[data-score="none"]', { hasText: "8 of 24" }).waitFor({ timeout: 15_000 });
    await test.locator('[data-do="start-test"]').click();
    await test.locator('[data-question="twice-that"] .board-marks > .mark').waitFor({ timeout: 30_000 });
    await test.locator('[data-do="stop-test"]').click();
    await test.locator('[data-test="stopped"]').waitFor({ timeout: 15_000 });
    await test.close();

    const again = await open("/#ai-test");
    await again.locator('[data-do="start-test"]', { hasText: "Go on from question" }).waitFor({ timeout: 15_000 });
    const [file] = await Promise.all([again.waitForEvent("download", { timeout: 120_000 }), again.locator('[data-do="start-test"]').click()]);
    const { runs, endedAt } = JSON.parse(await readFile(await file.path(), "utf8"));
    if (runs.length !== 120 || !endedAt || runs.some(({ steps }) => !steps.length)) problems.push(`own AI: saved ${runs.length} runs, ended ${endedAt}`);
    if (runs[0].refusals.length !== 1) problems.push("own AI: nobody sent back a quote that nobody wrote");
    await again.locator('.score[data-score="own"]', { hasText: "of 120" }).waitFor();
    await again.locator('[data-question="claire"] summary').click();
    await again.locator('[data-question="claire"] [data-do="play-run"]').first().click();
    await again.locator('.chosen[data-reader="ai"]', { hasText: "a true run from" }).waitFor({ timeout: 15_000 });
    await again.close();
  } catch (error) {
    problems.push(`own AI: ${error.message}`);
  }
  await context.close();
}

/**
 * Someone saves the proof of their answers, and checks it and one with a lie in it in the same visit. Somebody else
 * starts with that file, and asks the company afterwards. Neither may reload, because both orders have to work.
 */
async function checkAFile() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const other = await browser.newPage({ viewport: { width: 390, height: 844 } });
  for (const one of [page, other]) one.on("pageerror", (error) => problems.push(`proof file: ${error.message}`));
  const verdict = (words, on = page) => on.locator(".check-sheet h2", { hasText: words }).waitFor({ timeout: 15_000 });
  try {
    await page.goto(`${origins.local.forty}/`);
    await page.locator('[data-do="prepare"]').click();
    await page.locator('[data-do="send"]').click();
    await page.locator('[data-do="reply"]').first().click({ timeout: 30_000 });
    const [file] = await Promise.all([page.waitForEvent("download"), page.locator('[data-do="save-proof"]').click()]);
    const proof = { name: "proof.json", mimeType: "application/json", buffer: await readFile(await file.path()) };

    await other.goto(`${origins.local.forty}/#check`);
    await other.locator(".file-button input").setInputFiles(proof);
    await verdict("Every answer is real.", other);
    for (const name of ["back", "prepare", "send"]) await other.locator(`[data-do="${name}"]`).click({ timeout: 10_000 });
    await other.locator("[data-result]").first().waitFor({ timeout: 30_000 });

    await page.locator('header [data-do="proof"]').click();
    await page.locator('.panel [data-do="check"]').click();
    await page.locator(".file-button input").setInputFiles(proof, { timeout: 10_000 });
    await verdict("Every answer is real.");
    await page.locator('[data-do="turn-one"]').click();
    await verdict("It noticed.");
    await page.locator('[data-do="example"]').click();
    await verdict("Every answer is real.");
    await page.locator(".file-button input").setInputFiles({ name: "odd.json", mimeType: "application/json", buffer: Buffer.from("{}") });
    await verdict("This is not a proof file.");
  } catch (error) {
    problems.push(`proof file: ${error.message}`);
  }
  await other.close();
  await page.close();
}

/** The page plays Kenya's story by itself, to its end. */
async function watchTheStory() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on("pageerror", (error) => problems.push(`story: ${error.message}`));
  try {
    await page.goto(`${origins.local.forty}/`);
    await page.locator('[data-do="play"]').click();
    await page.locator('.story [data-do="story-own"]').waitFor({ timeout: 120_000 });
    // The panel's list shows whom the story talked to.
    const idle = await page.locator("#ns-anodes .ns-anode.idle .ns-aname").allTextContents();
    if (idle.length !== 1) problems.push(`story: the list still shows as idle ${idle.join(", ")}`);
    await page.locator('.story [data-do="story-own"]').click();
    await page.locator('[data-do="play"]').click();
    await page.locator(".story").waitFor();
    // By a link, as by a press, the page that checks a file has no story over it.
    await page.evaluate(() => (location.hash = "#check"));
    await page.locator("#check").waitFor();
    if (await page.locator(".story").count()) problems.push("story: it lies over the page that checks a file");
    await page.locator('[data-do="back"]').click();
    await page.locator('[data-do="play"]').waitFor();
    if (await page.locator(".story").count()) problems.push("story: it goes on after its end.");
  } catch (error) {
    problems.push(`story: ${error.message}`);
  }
  await page.close();
}

// Three at a time, because every one of them waits more than it works.
const lanes = [
  [() => walk("computer", { width: 1280, height: 800 })],
  [() => walk("phone", { width: 360, height: 780 })],
  [talk, writeForReal, byKeyboard, onAPhone, checkAFile, askEarly, ownAi, watchTheStory],
];
await Promise.all(
  lanes.map(async (lane) => {
    for (const part of lane) await part();
  }),
);

await browser.close();
for (const server of servers) server.close();
for (const problem of problems) console.error(problem);
const slowest = (Math.max(...times) / 1000).toFixed(1);
console.log(problems.length ? `${problems.length} problems.` : `The agents answered, every letter reached its ending, and every cheat was caught. The longest wait for a first answer, folding included, was ${slowest} s.`);
process.exitCode = problems.length ? 1 : 0;
