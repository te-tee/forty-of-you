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

const NAME = "the AI built into this browser";
const HOW = `Answer with JSON only, in one of two shapes.
To use tools: {"calls":[{"tool":"<name>","arguments":{...}}]}
To answer: {"answer":"<your words>"}
Use a tool only when you still need what it gives. When the results you have are enough, answer.`;

const chat: ChatModel["chat"] = async ({ messages, tools = [], signal, onContentDelta }) => {
  const system = messages.filter(({ role }) => role === "system").map(({ content }) => content ?? "");
  const list = tools.map(({ function: { name, description = "" } }) => `- ${name}: ${description}`);
  const session = await api()!.create({
    ...ENGLISH,
    initialPrompts: [{ role: "system", content: [...system, list.length ? `Your tools:\n${list.join("\n")}` : "", HOW].join("\n\n") }],
  });
  try {
    const text = await session.prompt(transcript(messages), { responseConstraint: stepSchema(tools), ...(signal && { signal }) });
    const step = readStep(text, tools);
    if (!step.calls.length) onContentDelta?.(step.answer);
    return answerOf(NAME, step.answer, step.calls);
  } finally {
    session.destroy();
  }
};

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
