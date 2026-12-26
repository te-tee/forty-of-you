/** What the organisers' runtime sends to a model, and what it wants back. */
export interface Message {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  name?: string;
  tool_calls?: { function: { name: string; arguments: string } }[];
}

export interface Tool {
  function: { name: string; description?: string; parameters?: object };
}

export interface ChatRequest {
  messages: Message[];
  tools?: Tool[];
  signal?: AbortSignal;
  onContentDelta?: (text: string) => void;
}

export interface ToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
}

export interface ChatAnswer {
  content: string;
  toolCalls: ToolCall[];
  finishReason: "stop" | "tool_calls";
  usage: null;
  model: string;
}

export interface ChatModel {
  /** The runtime's own mark for a model that needs no key and costs nothing. */
  mock: true;
  baseUrl: string;
  chat(request: ChatRequest): Promise<ChatAnswer>;
}

export const NO_KEY = { mock: true, baseUrl: "" } as const;

let calls = 0;

/** An answer in the shape the runtime reads: some tools to call, or words. */
export function answerOf(model: string, said: string, chosen: { tool: string; arguments: unknown }[]): ChatAnswer {
  return {
    content: chosen.length ? "" : said,
    toolCalls: chosen.map(({ tool, arguments: args }) => ({
      id: `call_real_${++calls}`,
      type: "function",
      function: { name: tool, arguments: typeof args === "string" ? args : JSON.stringify(args ?? {}) },
    })),
    finishReason: chosen.length ? "tool_calls" : "stop",
    usage: null,
    model,
  };
}
