import { answerOf, NO_KEY, type ChatAnswer, type ChatModel, type ChatRequest } from "./chat.ts";

/**
 * A true run of a real AI model, kept so that anyone can watch it without a key.
 *
 * Only the model's own decisions are kept: which tool it chose, and what it said. When it is played, the organisers'
 * runtime runs the same agents again, the other sites are asked again, and the page changes again. The model is the
 * only part that is not live, and the page says so.
 */
export interface Recording {
  version: 1;
  /** The model's own name, as its provider gave it. */
  model: string;
  recordedAt: string;
  /** What the visitor said, in order. */
  questions: string[];
  steps: RecordedStep[];
}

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
  #steps: RecordedStep[] = [];
  #model = "";
  #questions: string[] = [];
  #waiting: string | null = null;

  /** The same model, with a note of everything it decides. */
  watch<Model extends { chat: unknown }>(model: Model, onStep: () => void): Model {
    const chat = async (request: ChatRequest): Promise<ChatAnswer> => {
      const answer = await (model as unknown as ChatModel).chat(request);
      this.#model = answer.model || this.#model;
      // A question that plain rules answered is no part of this run.
      if (this.#waiting !== null) this.#questions.push(this.#waiting);
      this.#waiting = null;
      this.#steps.push({
        at: placeOf(request),
        said: answer.content,
        calls: answer.toolCalls.map(({ function: { name, arguments: args } }) => ({ tool: name, arguments: JSON.parse(args || "{}") })),
      });
      onStep();
      return answer;
    };
    return Object.create(model, { chat: { value: chat } }) as Model;
  }

  asked(question: string) {
    this.#waiting = question;
  }

  take(): Recording {
    return { version: 1, model: this.#model, recordedAt: new Date().toISOString(), questions: this.#questions, steps: this.#steps };
  }
}

/** Plays the model's part from a recording. */
export function played({ model, steps }: Recording): ChatModel {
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
