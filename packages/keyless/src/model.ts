/**
 * Stands in for the AI model when a visitor has no key.
 *
 * The organisers' runtime still runs the published agent network: the same agents, the same
 * tools, the same consent cards, the same limits. Only the choice of the next step comes from
 * the plain rules in this package instead of from a language model. It understands far less
 * than a model does, and says so when it does not understand.
 */

interface Message {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  name?: string;
}

interface ChatRequest {
  messages: Message[];
  tools?: { function: { name: string } }[];
  onContentDelta?: (text: string) => void;
}

/** What one agent can see when it decides what to do next. */
export interface Turn {
  /** What this agent was asked. */
  request: string;
  /** What came back from the tools it has called for this request, by tool name. */
  results: Map<string, ToolResult>;
  /** The full name of the first of its tools whose name contains `part`. */
  tool(part: string): string | undefined;
}

export interface ToolResult {
  text: string;
  /** What a website action returned, when it ran. */
  value: Record<string, unknown> | null;
}

interface Call {
  call: string;
  with?: object;
}

/** One tool, several at once, or an answer. */
export type Step = Call | { calls: Call[] } | { say: string };

/** An agent as plain rules. It takes over the agents that have the tool named in `has`. */
export interface Rules {
  has: string;
  next(turn: Turn): Step;
}

export interface KeylessModel {
  mock: true;
  baseUrl: string;
  chat(request: ChatRequest): Promise<object>;
}

export function keylessModel(agents: Rules[]): KeylessModel {
  let calls = 0;
  return {
    mock: true,
    baseUrl: "",
    async chat({ messages, tools = [], onContentDelta }) {
      const turn = turnFrom(messages, tools.map((tool) => tool.function.name));
      const agent = agents.find(({ has }) => turn.tool(has));
      const step: Step = agent?.next(turn) ?? { say: "This assistant needs an AI key." };
      const answer = { finishReason: "stop", usage: null, model: "plain rules on this page" };
      if ("say" in step) {
        onContentDelta?.(step.say);
        return { ...answer, content: step.say, toolCalls: [] };
      }
      const toolCalls = ("calls" in step ? step.calls : [step]).map(({ call, with: args = {} }) => {
        const name = turn.tool(call);
        if (!name) throw new Error(`This agent has no tool like "${call}".`);
        return { id: `call_${++calls}`, type: "function", function: { name, arguments: JSON.stringify(args) } };
      });
      return { ...answer, finishReason: "tool_calls", content: "", toolCalls };
    },
  };
}

function turnFrom(messages: Message[], tools: string[]): Turn {
  const asked = messages.findLastIndex(({ role }) => role === "user");
  const results = new Map<string, ToolResult>();
  for (const { role, name, content } of messages.slice(asked + 1)) {
    if (role === "tool" && name) results.set(name, { text: textOf(content ?? ""), value: valueOf(content ?? "") });
  }
  return {
    request: messages[asked]?.content ?? "",
    results,
    tool: (part) => tools.find((tool) => tool.includes(part)),
  };
}

/** Another agent's answer comes wrapped, with its words under "text". */
function textOf(content: string): string {
  try {
    const answer = JSON.parse(content) as { text?: unknown };
    return typeof answer.text === "string" ? answer.text : content;
  } catch {
    return content;
  }
}

/** The runtime wraps what an action returned in a receipt. */
function valueOf(content: string): Record<string, unknown> | null {
  try {
    const receipt = JSON.parse(content) as { status?: string; result?: unknown };
    return receipt.status === "succeeded" && typeof receipt.result === "object"
      ? (receipt.result as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/** The result of the first tool called whose name contains `part`. */
export function resultOf({ results }: Turn, part: string): ToolResult | undefined {
  return [...results].find(([name]) => name.includes(part))?.[1];
}
