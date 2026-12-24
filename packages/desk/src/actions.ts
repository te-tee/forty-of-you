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
