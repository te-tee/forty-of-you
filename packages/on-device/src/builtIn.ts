import { answerOf, NO_KEY, type ChatModel, type Message, type Tool } from "./chat.ts";

/**
 * The AI model that a browser brings along, such as Gemini Nano in Chrome on a computer (the Prompt API). It runs on
 * the visitor's own computer, needs no key, and sends nothing anywhere.
 *
 * The API gives text and no tool calls, so each step is asked for in a fixed shape: tools to call, or an answer.
 */

type Availability = "unavailable" | "downloadable" | "downloading" | "available";
interface Session {
  prompt(text: string, options: { responseConstraint: object; signal?: AbortSignal }): Promise<string>;
  destroy(): void;
}
interface LanguageModelApi {
  availability(options: object): Promise<Availability>;
  create(options: object): Promise<Session>;
}
const api = () => (globalThis as { LanguageModel?: LanguageModelApi }).LanguageModel;

const ENGLISH = {
  expectedInputs: [{ type: "text", languages: ["en"] }],
  expectedOutputs: [{ type: "text", languages: ["en"] }],
};

/** Whether this browser has a model of its own: ready, still to be fetched, or none. */
export async function builtInAi(): Promise<"none" | "to-fetch" | "ready"> {
  const state = await api()
    ?.availability(ENGLISH)
    .catch(() => "unavailable" as const);
  if (!state || state === "unavailable") return "none";
  return state === "available" ? "ready" : "to-fetch";
}

/** Gets the model ready. A browser fetches it once, and only after a press. `onProgress` goes from 0 to 1. */
export async function startBuiltInAi(onProgress: (part: number) => void): Promise<ChatModel> {
  const first = await api()!.create({
    ...ENGLISH,
    monitor(monitor: EventTarget) {
      monitor.addEventListener("downloadprogress", (event) => onProgress((event as ProgressEvent).loaded));
    },
  });
  first.destroy();
  return { ...NO_KEY, chat };
}

/** The browser and its version, such as "Chrome 150". The API does not say which model it runs. */
export function browserName(): string {
  const { userAgentData } = navigator as { userAgentData?: { brands: { brand: string; version: string }[] } };
  const known = userAgentData?.brands.filter(({ brand }) => !/not.*brand/i.test(brand)) ?? [];
  const { brand = "this browser", version = "" } = known.find(({ brand }) => brand !== "Chromium") ?? known[0] ?? {};
  return `${brand.replace(/^Google /, "")} ${version}`.trim();
}
export const builtInName = () => `the AI built into ${browserName()}`;

const HOW = `Answer with JSON only, in one of two shapes.
To use tools: {"calls":[{"tool":"<name>","arguments":{...}}]}
To answer: {"answer":"<your words>"}
Use a tool when you need what it gives, or when your instructions tell you to call it. Answer once nothing is left to do.`;

const chat: ChatModel["chat"] = async ({ messages, tools: all = [], signal, onContentDelta }) => {
  const tools = toolsFor(messages, all);
  const system = messages.filter(({ role }) => role === "system").map(({ content }) => withoutWidgets(content ?? ""));
  const list = tools.map(({ function: { name, description = "" } }) => `- ${name}: ${description}`);
  const session = await api()!.create({
    ...ENGLISH,
    initialPrompts: [{ role: "system", content: [...system, list.length ? `Your tools:\n${list.join("\n")}` : "", HOW].join("\n\n") }],
  });
  try {
    const text = await session.prompt(transcript(messages), { responseConstraint: stepSchema(tools), ...(signal && { signal }) });
    const step = readStep(text, tools);
    if (!step.calls.length) onContentDelta?.(step.answer);
    return answerOf(builtInName(), step.answer, step.calls);
  } finally {
    session.destroy();
  }
};

/** The runtime offers every agent a tool for drawing widgets, and explains it at length. A small model needs neither. */
const withoutWidgets = (system: string) => system.split("CRUSE invocation context")[0]!.trim();

/** The tools that are any use now. An errand from the page names whom to call, so nobody else is offered for it. */
export function toolsFor(messages: Message[], tools: Tool[]): Tool[] {
  const useful = tools.filter(({ function: { name } }) => name !== "render_cruse");
  const request = messages.findLast(({ role }) => role === "user")?.content ?? "";
  if (!request.startsWith("Errand:")) return useful;
  const named = useful.filter(({ function: { name } }) => request.includes(name));
  return named.length ? named : useful;
}

/** Everything so far, in words. */
function transcript(messages: Message[]): string {
  return messages
    .filter(({ role }) => role !== "system")
    .map(({ role, name, content, tool_calls: calls }) => {
      if (role === "tool") return `Result of ${name}:\n${content}`;
      if (calls?.length) return `You called: ${calls.map(({ function: { name: tool, arguments: args } }) => `${tool} ${args}`).join("; ")}`;
      return `${role === "user" ? "Request" : "You said"}: ${content}`;
    })
    .join("\n\n");
}

/** The only shapes a step may have, so that the model cannot name a tool that is not there. */
export function stepSchema(tools: Tool[]): object {
  const answer = { type: "object", properties: { answer: { type: "string" } }, required: ["answer"], additionalProperties: false };
  if (!tools.length) return answer;
  const call = tools.map(({ function: { name, parameters } }) => ({
    type: "object",
    properties: { tool: { const: name }, arguments: loosened(parameters ?? { type: "object" }) },
    required: ["tool", "arguments"],
    additionalProperties: false,
  }));
  const calls = { type: "object", properties: { calls: { type: "array", minItems: 1, items: { anyOf: call } } }, required: ["calls"], additionalProperties: false };
  return { anyOf: [calls, answer] };
}

/** Tight limits on length make a small model write nonsense. The runtime checks them again anyway. */
function loosened(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(loosened);
  if (typeof schema !== "object" || schema === null) return schema;
  return Object.fromEntries(
    Object.entries(schema)
      .filter(([key, value]) => !(["maxLength", "minLength", "format"].includes(key) && typeof value !== "object") && !key.startsWith("x-"))
      .map(([key, value]) => [key, loosened(value)]),
  );
}

function readStep(text: string, tools: Tool[]): { answer: string; calls: { tool: string; arguments: unknown }[] } {
  let step: { answer?: unknown; calls?: { tool: string; arguments: unknown }[] };
  try {
    step = JSON.parse(text);
  } catch {
    throw new Error("The AI in this browser did not finish its answer. Ask again.");
  }
  const calls = (Array.isArray(step.calls) ? step.calls : []).filter(({ tool }) => tools.some(({ function: { name } }) => name === tool));
  if (!calls.length && typeof step.answer !== "string") throw new Error("The AI in this browser lost the thread. Ask again.");
  return { answer: String(step.answer ?? ""), calls };
}
