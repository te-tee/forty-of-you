import { describe, expect, it } from "vitest";
import { answerOf, NO_KEY, type ChatModel, type ChatRequest } from "../packages/on-device/src/chat.ts";
import { played, Recorder, stepSchema, toolsFor } from "../packages/on-device/src/index.ts";

const tool = (name: string) => ({ function: { name, description: "", parameters: { type: "object", properties: { request: { type: "string", maxLength: 40 } } } } });
const ask = (text: string, results = 0, tools = ["test_picker"]): ChatRequest => ({
  messages: [{ role: "system", content: "You are the guide." }, { role: "user", content: text }, ...Array.from({ length: results }, () => ({ role: "tool" as const, name: tools[0]!, content: "{}" }))],
  tools: tools.map(tool),
});

/** Chooses its tool first, and speaks once it has a result. */
const model: ChatModel = {
  ...NO_KEY,
  chat: async ({ messages }) =>
    messages.some(({ role }) => role === "tool") ? answerOf("a model", "Names first.", []) : answerOf("a model", "", [{ tool: "test_picker", arguments: { request: "my name" } }]),
};

describe("a run that was kept", () => {
  it("plays back exactly what the model chose and said, whatever order the agents ask in", async () => {
    const recorder = new Recorder();
    const watched = recorder.watch(model);
    await watched.chat(ask("Was it my name?"));
    await watched.chat(ask("Was it my name?", 1));
    expect(recorder.model).toBe("a model");
    expect(recorder.steps).toHaveLength(2);

    const again = played(recorder.model, recorder.steps);
    expect((await again.chat(ask("Was it my name?", 1))).content).toBe("Names first.");
    expect((await again.chat(ask("Was it my name?"))).toolCalls[0]!.function).toEqual({ name: "test_picker", arguments: '{"request":"my name"}' });
  });

  it("keeps arguments that are no JSON as the model wrote them", async () => {
    const recorder = new Recorder();
    const sloppy: ChatModel = { ...NO_KEY, chat: async () => answerOf("a model", "", [{ tool: "test_picker", arguments: "{not json" }]) };
    await recorder.watch(sloppy).chat(ask("Hello?"));
    const again = await played("a model", recorder.steps).chat(ask("Hello?"));
    expect(again.toolCalls[0]!.function.arguments).toBe("{not json");
  });

  it("never makes up an answer it does not have", async () => {
    await expect(played("a model", []).chat(ask("Anything?"))).rejects.toThrow("no answer to that");
  });
});

describe("the shape a step may have", () => {
  it("names only the tools that are there, without the tight limits a small model trips over", () => {
    const schema = JSON.stringify(stepSchema([tool("test_picker"), tool("clerk")]));
    expect(schema).toContain('"const":"test_picker"');
    expect(schema).toContain('"const":"clerk"');
    expect(schema).not.toContain("maxLength");
  });

  it("offers an errand only whom it names, and never the runtime's widgets", () => {
    const names = (text: string) => toolsFor(ask(text).messages, ["test_picker", "clerk", "render_cruse"].map(tool)).map((one) => one.function.name);
    expect(names("Errand: have test_picker read it.")).toEqual(["test_picker"]);
    expect(names("Was it my name?")).toEqual(["test_picker", "clerk"]);
  });
});
