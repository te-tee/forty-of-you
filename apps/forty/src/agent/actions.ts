import { NO_INPUT, type SiteAction } from "@forty/agent-site/actions";
import { ABOUT } from "../about.ts";

export const readAbout: SiteAction = {
  name: "read_about",
  description:
    "Read what this site does, what it cannot do, and the names and pages of the lender and the three witnesses. Call it before you describe the site or name a partner.",
  effect: "read",
  inputSchema: NO_INPUT,
  execute: () => ABOUT,
};

export const listChangeableFacts: SiteAction = {
  name: "list_changeable_facts",
  description: "List the facts about a person that can be changed to see whether the answer changes, with their ids.",
  effect: "read",
  inputSchema: NO_INPUT,
  execute: () => ({
    facts: [
      { id: "sex", label: "Sex" },
      { id: "origin", label: "Origin" },
      { id: "age", label: "Age" },
      { id: "neighbourhood", label: "Neighbourhood", standsInFor: "origin" },
    ],
  }),
};
