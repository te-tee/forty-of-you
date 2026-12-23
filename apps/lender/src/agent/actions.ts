import { NO_INPUT, type SiteAction } from "@forty/agent-site/actions";
import { LENDER } from "../lender.ts";

export const readLenderFacts: SiteAction = {
  name: "read_lender_facts",
  description:
    "Read the facts about this lender: that it is invented, what its AI is, which facts the AI reads and how to check a decision. Call it for any question about the lender or its AI.",
  effect: "read",
  inputSchema: NO_INPUT,
  execute: () => LENDER,
};
