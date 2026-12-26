import { describe, expect, it } from "vitest";
import { answerOf, NO_KEY, type ChatModel, type ChatRequest } from "../packages/on-device/src/chat.ts";
import { played, Recorder, stepSchema } from "../packages/on-device/src/index.ts";

const tool = (name: string) => ({ function: { name, description: "", parameters: { type: "object", properties: { request: { type: "string", maxLength: 40 } } } } });
const ask = (text: string, results = 0, tools = ["twin_maker"]): ChatRequest => ({
  messages: [{ role: "system", content: "You are the guide." }, { role: "user", content: text }, ...Array.from({ length: results }, () => ({ role: "tool" as const, name: tools[0]!, content: "{}" }))],
  tools: tools.map(tool),
});

/** Chooses its tool first, and speaks once it has a result. */
const model: ChatModel = {
  ...NO_KEY,
  chat: async ({ messages }) =>
    messages.some(({ role }) => role === "tool") ? answerOf("a model", "Names first.", []) : answerOf("a model", "", [{ tool: "twin_maker", arguments: { request: "my name" } }]),
};

describe("a recorded run", () => {
  it("plays back exactly what the model chose and said, whatever order the agents ask in", async () => {
    const recorder = new Recorder();
    const watched = recorder.watch(model, () => {});
    recorder.asked("Was it my name?");
    await watched.chat(ask("Was it my name?"));
    await watched.chat(ask("Was it my name?", 1));
    const run = recorder.take();
    expect(run).toMatchObject({ model: "a model", questions: ["Was it my name?"] });

    const again = played(run);
    expect((await again.chat(ask("Was it my name?", 1))).content).toBe("Names first.");
    expect((await again.chat(ask("Was it my name?"))).toolCalls[0]!.function).toEqual({ name: "twin_maker", arguments: '{"request":"my name"}' });
  });

  it("never makes up an answer it does not have", async () => {
    await expect(played({ version: 1, model: "a model", recordedAt: "", questions: [], steps: [] }).chat(ask("Anything?"))).rejects.toThrow("no answer to that");
  });

  it("leaves out what plain rules answered", () => {
    const recorder = new Recorder();
    recorder.asked("Hello?");
    expect(recorder.take().questions).toEqual([]);
  });
});

describe("the shape a step may have", () => {
  it("names only the tools that are there, without the tight limits a small model trips over", () => {
    const schema = JSON.stringify(stepSchema([tool("twin_maker"), tool("clerk")]));
    expect(schema).toContain('"const":"twin_maker"');
    expect(schema).toContain('"const":"clerk"');
    expect(schema).not.toContain("maxLength");
  });
});
