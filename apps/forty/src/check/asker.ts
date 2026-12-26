import type { AgentHandle, ErrandResult, Exchange } from "@forty/agent-site/client";
import { readSeals, type Seal } from "@forty/protocol";
import { answerFrom, bytes, post, type Asked, type ProvedAnswers, type ProveQuestion } from "./company.ts";
import type { Place } from "./ask.ts";

/** Whoever brings the questions to the other sites and the answers back. The check trusts neither. */
export interface Asker {
  /** What each witness holds, or null for one that did not answer. */
  seals(witnesses: Place[], company: Place): Promise<(Seal[] | null)[]>;
  prove(company: Place, letter: string, question: ProveQuestion): Promise<Asked<ProvedAnswers>>;
}

/** The page's own code asks, over plain requests. */
export const directly: Asker = {
  async seals(witnesses) {
    const asked = await Promise.allSettled(witnesses.map(({ origin }) => readSeals(origin, AbortSignal.timeout(10_000))));
    return asked.map((list) => (list.status === "fulfilled" ? list.value : null));
  },
  prove: ({ origin }, _, question) => post<ProvedAnswers>(origin, question),
};

/** What one site's agent was asked and said, for the page to show. */
export interface Said extends Exchange {
  name: string;
}

/** Agents of other sites that do not answer by then are asked by the page itself. */
const WITNESSES_ANSWER_WITHIN = 9_000;
const COMPANY_ANSWERS_WITHIN = 30_000;

/**
 * This site's agents ask the other sites' agents. A site whose agent hands nothing back is asked by the page itself,
 * so a visitor always gets an answer, and `onSaid` never shows words that nobody said.
 */
export function throughAgents(agent: Pick<AgentHandle, "errand">, onSaid: (said: Said[]) => void): Asker {
  const heard: Said[][] = [[], []];
  const listen = (part: 0 | 1, places: Place[]) => (exchanges: Exchange[]) => {
    heard[part] = exchanges.flatMap((exchange) => {
      const place = places.find(({ origin }) => origin === exchange.origin);
      return place ? [{ ...exchange, name: place.name }] : [];
    });
    onSaid(heard.flat());
  };
  const send = (part: 0 | 1, places: Place[], request: string, carries: Record<string, unknown>, within: number) => {
    const late = new Promise<null>((resolve) => setTimeout(resolve, within, null));
    const errand = agent.errand({ request, carries, from: places.map(({ origin }) => origin), onExchange: listen(part, places) }).catch((problem: unknown) => {
      console.warn("The agents could not do this errand.", problem);
      return null;
    });
    return Promise.race([errand, late]);
  };
  const from = (result: ErrandResult | null, { origin }: Place) => result?.handedBack.get(origin);

  return {
    async seals(witnesses, company) {
      const request = `Errand: ask fernleigh_seals, dockside_seals and borrowers_table_seals which fingerprints they hold for ${company.name}, and since when.`;
      const result = await send(0, witnesses, request, {}, WITNESSES_ANSWER_WITHIN);
      return Promise.all(
        witnesses.map(async (witness) => {
          const seals = from(result, witness)?.seals;
          if (Array.isArray(seals)) return seals as Seal[];
          return (await directly.seals([witness], company))[0]!;
        }),
      );
    },
    async prove(company, letter, question) {
      const body = JSON.stringify(question);
      const request = `Errand: have messenger take letter ${letter} and the eighty questions about it to ${company.name}.`;
      const result = await send(1, [company], request, { question: body }, COMPANY_ANSWERS_WITHIN);
      const answer = from(result, company)?.company_answer as { status: number; text: string } | undefined;
      if (typeof answer?.status !== "number" || typeof answer.text !== "string") return directly.prove(company, letter, question);
      return { answer: answerFrom<ProvedAnswers>(answer.status, answer.text), sentBytes: bytes(body), receivedBytes: bytes(answer.text) };
    },
  };
}
