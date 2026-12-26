import { answerOf, NO_KEY, type ChatAnswer, type ChatModel, type ChatRequest } from "./chat.ts";

/**
 * What a real AI model decided, step by step, kept so that anyone can watch it without a key.
 *
 * Only the model's own decisions are kept: which tool it chose, and what it said. When they are played, the organisers'
 * runtime runs the same agents again and the page changes again. The model is the only part that is not live, and the
 * page says so.
 */
export interface RecordedStep {
  /** Which agent this was, by its tools, and where it was in its work. */
  at: string;
  said: string;
  calls: { tool: string; arguments: unknown }[];
}

/** The same agent, asked the same thing, with as many results in hand. */
function placeOf({ messages, tools = [] }: ChatRequest): string {
  const asked = messages.findLastIndex(({ role }) => role === "user");
  const names = tools.map(({ function: { name } }) => name).sort();
  const results = messages.slice(asked + 1).filter(({ role }) => role === "tool").length;
  return JSON.stringify([names, messages[asked]?.content ?? "", results]);
}

export class Recorder {
  /** Everything the model decided so far, in order. */
  readonly steps: RecordedStep[] = [];
  /** The model's own name, as its provider gave it. */
  model = "";

  /** The same model, with a note of everything it decides. */
  watch<Model extends { chat: unknown }>(model: Model): Model {
    const chat = async (request: ChatRequest): Promise<ChatAnswer> => {
      const answer = await (model as unknown as ChatModel).chat(request);
      this.model = answer.model || this.model;
      this.steps.push({
        at: placeOf(request),
        said: answer.content,
        calls: answer.toolCalls.map(({ function: { name, arguments: args } }) => ({ tool: name, arguments: argumentsIn(args) })),
      });
      return answer;
    };
    return Object.create(model, { chat: { value: chat } }) as Model;
  }
}

/** A model can write arguments that are no JSON. The runtime turns them down, and the note keeps them as they are. */
function argumentsIn(text: string): unknown {
  try {
    return JSON.parse(text || "{}");
  } catch {
    return text;
  }
}

/** Plays the model's part from what was kept. */
export function played(model: string, steps: RecordedStep[]): ChatModel {
  const left = [...steps];
  return {
    ...NO_KEY,
    async chat(request) {
      const at = placeOf(request);
      const index = left.findIndex((step) => step.at === at);
      if (index < 0) throw new Error("The recording has no answer to that. Ask your own question with plain rules, or with your own AI.");
      const { said, calls } = left.splice(index, 1)[0]!;
      if (!calls.length) request.onContentDelta?.(said);
      return answerOf(model, said, calls);
    },
  };
}
