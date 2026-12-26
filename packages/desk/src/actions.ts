import { NO_INPUT, type SiteAction } from "@forty/agent-site/actions";
import { desk } from "./desk.ts";

export const readCompanyFacts: SiteAction = {
  name: "read_company_facts",
  description:
    "Read the facts about this company: that it is invented, what its AI is, which facts the AI reads and how to check a decision. Call it for any question about the company or its AI.",
  effect: "read",
  inputSchema: NO_INPUT,
  execute: () => {
    const { name, invented, ai, reads, hidden, checking } = desk;
    return { name, invented, ai, reads, hidden, checking };
  },
};

/** What a company answers about a letter, exactly as its server gave it. The page that asked reads it, and no AI model. */
export interface CompanyAnswer {
  status: number;
  text: string;
}

export const answerLetter: SiteAction = {
  name: "answer_letter",
  description:
    "Have this company's AI answer the questions that came with a letter it wrote, and prove the answers. The letter and the questions travel as private data, which you never see. Call it only when someone brings a letter and asks for answers about it.",
  effect: "read",
  slyData: { reads: ["question"], writes: ["company_answer"] },
  inputSchema: NO_INPUT,
  execute: async (_: never, { slyData: { question } }) => {
    if (typeof question !== "string") return { ok: false, reason: "No letter came with this request." };
    const response = await fetch("/api/ask", { method: "POST", body: question });
    const text = await response.text();
    const company_answer: CompanyAnswer = { status: response.status, text };
    if (!response.ok) {
      const refused = response.status === 403;
      return { ok: false, reason: refused ? "We will not answer questions about this letter." : "Our server could not answer just now.", sly_data: { company_answer } };
    }
    const { answers, proveMs } = JSON.parse(text) as { answers: string; proveMs: number };
    return { ok: true, answers: answers.length, provedInSeconds: Math.round(proveMs / 100) / 10, sly_data: { company_answer } };
  },
};
