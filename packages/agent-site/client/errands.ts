/**
 * Errands: the page asks this site's own agents to talk to other sites' agents, after the visitor has pressed.
 *
 * An errand runs the published network in the organisers' runtime, as the chat does, but apart from the chat. What
 * must stay private travels as the runtime's private context (sly_data), so no AI model ever reads it. What another
 * site hands back is kept by the site it came from, so that one site can never speak for another. Agents carry, and
 * the page's own code checks.
 */

type Private = Record<string, unknown>;

/** One question from this site's agents to another site's agent. */
export interface Exchange {
  /** The other site's address. */
  origin: string;
  asked: string;
  /** What its agent said, or null while it is on its way. */
  said: string | null;
}

export interface Errand {
  /** What the agents are asked to do, in plain words. */
  request: string;
  /** What travels with it. Only an agent whose network lets it through may pass it on. */
  carries?: Private;
  /** The sites that must hand something back. Once they have, the errand is over, whatever our agents still say about it. */
  from: string[];
  /** Called with every exchange so far, whenever one starts or is answered. */
  onExchange?(exchanges: Exchange[]): void;
}

export interface ErrandResult {
  exchanges: Exchange[];
  /** What each site handed back apart from its words, by its address. */
  handedBack: Map<string, Private>;
}

interface Session {
  base: string;
  invoke(request: { user_message: { text: string } }, options: unknown): Promise<{ result: { text: string }; slyData?: Private }>;
}

export interface ErrandEngine {
  loadTop(): Promise<unknown>;
  resolveRemote(...input: unknown[]): Promise<Session>;
  runTurn(text: string, options: { slyData: Private }): Promise<unknown>;
  resetHistory(): void;
  onConsent: (info: unknown) => Promise<string>;
}

/** Something this site's agents do on the page itself, apart from the chat. */
export interface Work {
  request: string;
  /** Settles once the page has what it wanted. Our agents are stopped then, whatever they still wanted to say. */
  done: Promise<unknown>;
}

/** Runs one piece of work on an engine of its own. Gives back what the agents said, or null when they were stopped. */
export async function runWork(engine: ErrandEngine, { request, done }: Work): Promise<string | null> {
  const turn = engine.runTurn(request, { slyData: {} }) as Promise<{ text: string }>;
  return Promise.race([turn.then(({ text }) => text), done.then(() => null)]);
}

/** Runs one errand on an engine of its own. The visitor's press was the yes, so nothing asks again. */
export async function runErrand(engine: ErrandEngine, { request, carries = {}, from, onExchange }: Errand): Promise<ErrandResult> {
  const exchanges: Exchange[] = [];
  const handedBack = new Map<string, Private>();
  const tell = () => onExchange?.(exchanges.map((exchange) => ({ ...exchange })));
  const resolveRemote = engine.resolveRemote.bind(engine);
  let everyoneHas = () => {};
  const everyone = new Promise<void>((resolve) => (everyoneHas = resolve));
  engine.onConsent = async () => "allow";
  engine.resolveRemote = async (...input) => {
    const session = await resolveRemote(...input);
    const origin = new URL(session.base).origin;
    return Object.create(session, {
      invoke: {
        value: async (...asked: Parameters<Session["invoke"]>) => {
          const exchange: Exchange = { origin, asked: asked[0].user_message.text, said: null };
          exchanges.push(exchange);
          tell();
          const answer = await session.invoke(...asked);
          exchange.said = answer.result.text;
          handedBack.set(origin, answer.slyData ?? {});
          tell();
          if (from.every((site) => handedBack.has(site))) everyoneHas();
          return answer;
        },
      },
    }) as Session;
  };
  await Promise.race([engine.runTurn(request, { slyData: carries }), everyone]);
  return { exchanges, handedBack };
}
