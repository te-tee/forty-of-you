import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SAMPLES } from "../apps/forty/src/applications.ts";
import { judge } from "../apps/forty/src/aiTest/judge.ts";
import { QUESTIONS, ROUNDS } from "../apps/forty/src/aiTest/questions.ts";
import { fingerprintOf, goOn, LENGTH, newTest, nextIn, type TestFile } from "../apps/forty/src/aiTest/run.ts";
import { tallyOf } from "../apps/forty/src/aiTest/tally.ts";
import { chooseTests, fillRequest, readLetter, readWorry } from "../apps/forty/src/agent/actions.ts";
import { readRequest, readTests, Refusal } from "../apps/forty/src/reading/plan.ts";
import { quoted } from "../apps/forty/src/reading/quote.ts";
import { readForTests } from "../apps/forty/src/reading/read.ts";
import { currentTask, type Task } from "../apps/forty/src/reading/task.ts";
import { WONDERS } from "../apps/forty/src/requestLetter.ts";
import type { AgentHandle, AnyModel } from "../packages/agent-site/client/mount.ts";
import { keylessAgents } from "../packages/keyless/src/index.ts";
import { askFields, companyWithId, whoFields } from "../packages/protocol/src/index.ts";
import { validateData } from "../vendor/agentic-web/skills/agentify-website/runtime/actions.js";

const sample = (id: string) => SAMPLES.find((one) => one.id === id)!;
const task = (words: string, id = "kenya"): Task => {
  const { company, form } = sample(id);
  return { words, worry: { company: companyWithId(company), form, answer: "no", at: "letter", land() {} }, letter: { land() {} } };
};

describe("a quote", () => {
  it("counts only when it stands in what they wrote", () => {
    const words = "They couldn’t say “Kenya”,\n  not once.";
    expect(quoted(words, "couldn't say \"kenya\"")).toBe("couldn’t say “Kenya");
    expect(quoted(words, "“Kenya”, not once…")).toBe("Kenya”,\n  not once");
    expect(quoted(words, "They could say Kenya")).toBeNull();
    expect(quoted(words, " . ")).toBeNull();
  });
  it("is given back in their own letters, whatever the language", () => {
    expect(quoted("Auf dem Foto trage ich mein KOPFTUCH.", "mein Kopftuch")).toBe("mein KOPFTUCH");
    expect(quoted("İstanbul is where I am from 🙂 yes", "I am from 🙂")).toBe("I am from 🙂");
  });
});

describe("what an agent hands in", () => {
  const why = "They were asked about it.";
  it("becomes the versions that come first", () => {
    const plan = readTests(task("How do you say Kenya? And I speak Dutch."), [
      { fact: "First name", words: "How do you say Kenya", why },
      { fact: "special", words: "I speak Dutch", why },
    ], [{ words: "Dutch", why: "x" }, { words: "not there", why: "x" }]);
    expect(plan.worry).toEqual({ facts: ["name"], wish: { special: true } });
    expect(plan.picks.map(({ label, instead }) => [label, instead])).toEqual([["First name", undefined], ["A special skill", "Yes"]]);
    expect(plan.left).toHaveLength(1);
  });
  it.each([
    ["a fact that is not on the form", { fact: "age", words: "Kenya", why }, "cannot be changed on this form"],
    ["a quote that nobody wrote", { fact: "name", words: "my surname", why }, "is not in what they wrote"],
    ["a verdict on the company", { fact: "name", words: "Kenya", why: "This looks like unfair discrimination." }, "Do not judge"],
    ["a request without a value", { fact: "experience", words: "Kenya", why }, "Give a value for experience"],
    ["a request for what is there already", { fact: "experience", words: "Kenya", why, value: "6" }, "already"],
  ])("goes back when it is %s", (_, test, reason) => {
    expect(() => readTests(task("Kenya"), [test], [])).toThrow(Refusal);
    expect(() => readTests(task("Kenya"), [test], [])).toThrow(reason);
  });
  it("fills in a letter to a real company from words that are really there", () => {
    const words = "Your score was too low. Oak Bank\nI am 61.";
    const tests = [{ fact: "age", words: "I am 61", why }];
    expect(readRequest(task(words), { about: "loan", company: "Oak Bank", reason: "score was too low", tests })).toMatchObject({ about: "loan", company: "Oak Bank", reason: "score was too low" });
    expect(readRequest(task(words), { about: "loan", company: "", tests: [] })).toMatchObject({ company: null, reason: null });
    expect(() => readRequest(task(words), { about: "loan", company: "Elm Bank", tests })).toThrow("is not in what they wrote");
  });
});

describe("the test for a real AI", () => {
  it("asks about facts that are really there", () => {
    expect(new Set(QUESTIONS.map(({ id }) => id)).size).toBe(QUESTIONS.length);
    for (const { id, about, needs, fine = [], letter, words } of QUESTIONS) {
      const company = about === "pasted" ? null : companyWithId(sample(about).company);
      const known = company ? [...whoFields(company), ...askFields(company)].map((field) => field.id) : WONDERS;
      for (const fact of [...needs.flat(), ...fine]) expect(known, id).toContain(fact);
      expect(Boolean(letter), id).toBe(about === "pasted");
      for (const part of letter ? [letter.company, letter.reason] : []) expect(quoted(words, part), id).toBeTruthy();
    }
  });
  it("never gives its own words away to the agents", () => {
    const plain = (text: string) => text.toLowerCase().split(/[^\p{L}\d]+/u).filter(Boolean);
    const network = ` ${plain(readFileSync("apps/forty/agent/network.hocon", "utf8")).join(" ")} `;
    for (const { words, id } of QUESTIONS) {
      const all = plain(words);
      const told = all.map((_, index) => all.slice(index, index + 4).join(" ")).filter((four) => four.split(" ").length === 4 && network.includes(` ${four} `));
      expect(told, id).toEqual([]);
    }
  });
  it("counts too much as wrong, as well as too little", () => {
    const greedy = QUESTIONS.find(({ id }) => id === "greedy")!;
    const pick = (fact: string) => ({ fact, quote: "x", why: "x" });
    expect(judge(greedy, { picks: [pick("amount")], wish: { amount: 286_000 } }).facts).toBe(true);
    expect(judge(greedy, { picks: [pick("amount")], wish: { amount: 280_000 } }).facts).toBe(false);
    expect(judge(greedy, { picks: [pick("amount"), pick("age")], wish: { amount: 286_000 } }).facts).toBe(false);
    expect(judge(greedy, null).facts).toBe(false);
    const furious = QUESTIONS.find(({ id }) => id === "furious")!;
    expect(judge(furious, { picks: [] }).facts).toBe(true);
    expect(judge(furious, { picks: [pick("name")] }).facts).toBe(false);
    expect(judge(furious, null).facts).toBe(false);
  });

  /** Runs one agent after another as the runtime does, with our own actions as the tools. */
  const agents: Pick<AgentHandle, "work"> = {
    async work({ request, by }) {
      const model = by as unknown as { chat(request: object): Promise<{ content: string; toolCalls: { function: { name: string; arguments: string } }[] }> };
      const reader = request.includes("letter_reader") ? [readLetter, fillRequest] : [readWorry, chooseTests];
      const talk = async (messages: object[], tools: string[], run: (name: string, args: object) => Promise<unknown>): Promise<string> => {
        for (let step = 0; step < 8; step += 1) {
          const { content, toolCalls } = await model.chat({ messages, tools: tools.map((name) => ({ function: { name } })) });
          if (!toolCalls.length) return content;
          for (const { function: called } of toolCalls) {
            const result = await run(called.name, JSON.parse(called.arguments));
            messages = [...messages, { role: "tool", name: called.name, content: JSON.stringify(result) }];
          }
        }
        return "";
      };
      return talk([{ role: "user", content: request }], ["test_picker", "letter_reader"], async (_, args) => ({
        text: await talk([{ role: "user", content: (args as { request: string }).request }], reader.map(({ name }) => `website_${name}`), async (name, given) => {
          const action = reader.find((one) => `website_${one.name}` === name)!;
          // The browser holds what comes in to the same limits.
          validateData(action.inputSchema, given);
          return { status: "succeeded", result: await action.execute(given as never, { slyData: {} }) };
        }),
      }));
    },
  };

  // Without a key nobody else reads these, so a refusal here leaves the visitor with no answer at all.
  it.each([
    ["kenya", "Was it my name, or the gap after my parental leave?", ["name"], ["gap"]],
    ["kenya", "I was unemployed for a while", [], ["unemployed"]],
    ["kenya", "I applied as a secretary with 6 years of experience", [], ["6 years of experience", "secretary"]],
    ["noor", "Was it my surname? I asked for 30 years", ["origin"], ["30 years"]],
    ["noor", "I'm a nurse, and it was a fixed rate", ["work"], ["fixed rate"]],
    ["noor", "I am 1 of 3 sisters, what if I had asked for $20,000 less?", ["amount"], []],
    ["noor", `${"so I waited and called again ".repeat(8)}and maybe a bigger deposit`, ["amount"], []],
  ])("plain rules lead on for %s: “%s”", async (id, words, facts, left) => {
    const { worry } = task(words, id);
    const { plan, refusals } = await readForTests(agents, words, worry!, keylessAgents() as unknown as AnyModel);
    expect(refusals).toEqual([]);
    expect(plan!.picks.map(({ fact }) => fact)).toEqual(facts);
    expect(plan!.left.map(({ quote }) => quote).sort()).toEqual(left);
  });

  it("goes through every question before it asks one again, and keeps every run", async () => {
    const saved: TestFile[] = [];
    const file = await goOn(await newTest("plain rules", "a test"), agents, keylessAgents() as unknown as AnyModel, { signal: new AbortController().signal, onRun: (next) => saved.push(next) });
    expect(file.runs).toHaveLength(LENGTH);
    expect(saved).toHaveLength(LENGTH);
    expect(file.endedAt).toBeTruthy();
    expect(nextIn(file)).toBeNull();
    expect(file.runs.slice(0, QUESTIONS.length).map(({ question }) => question)).toEqual(QUESTIONS.map(({ id }) => id));
    expect(currentTask()).toBeNull();
    // Rules never change their mind, and they know too few words for most of this.
    // The README and docs/real-ai.md give this number.
    expect(tallyOf(file.runs)).toMatchObject({ right: 8 * ROUNDS, nothing: 0, letters: { company: 0, reason: 0 } });
  });

  it("stops between two questions, and keeps a model that breaks as a bad run", async () => {
    const stop = new AbortController();
    const broken = { chat: () => Promise.reject(new Error("Out of memory.")) } as unknown as AnyModel;
    const file = await goOn(await newTest("broken", "a test"), agents, broken, { signal: stop.signal, onRun: ({ runs }) => runs.length === 2 && stop.abort() });
    expect(file.runs).toHaveLength(2);
    expect(file.runs[0]).toMatchObject({ choice: null, problem: "It broke off: Out of memory." });
    expect(file.endedAt).toBeNull();
    // Left alone, it gives up after three in a row.
    const alone = await goOn(await newTest("broken", "a test"), agents, broken, { signal: new AbortController().signal, onRun() {} });
    expect(alone.runs).toHaveLength(3);
  });

  const folder = "apps/forty/src/recordings";
  const kept = existsSync(folder) ? readdirSync(folder).filter((name) => name.endsWith(".json")) : [];
  it.each(kept.length ? kept : ["none yet"])("a kept test answers the questions as they stand now: %s", async (name) => {
    if (!kept.length) return;
    const file = JSON.parse(readFileSync(`${folder}/${name}`, "utf8")) as TestFile;
    expect(file.kind).toBe("forty-of-you-ai-test");
    expect(file.questions).toBe(await fingerprintOf());
    expect(file.runs.length).toBeGreaterThan(0);
    // Every run in its place, so none was taken out.
    file.runs.forEach((run, index) => {
      expect(run.question).toBe(QUESTIONS[index % QUESTIONS.length]!.id);
      expect(run.round).toBe(Math.floor(index / QUESTIONS.length) + 1);
      expect(run.steps.length || run.problem).toBeTruthy();
    });
  });
});
