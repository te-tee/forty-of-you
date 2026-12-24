import { origins } from "@forty/agent-site/origins";

/** What this site does and does not do, on the page and to agents. */
export const ABOUT = {
  does: [
    "Shows what a company's AI would have answered if things had been different: first who you are, then what you ask for.",
    "Checks in your browser that the answers come from the same AI that wrote your decision letter.",
  ],
  doesNot: [
    "It never says that a company or a decision was fair or unfair.",
    "It works for small scoring models only, not for chat AIs.",
    "The company has to join. If it refuses, the page can only write the request letter.",
  ],
  /** The companies that have joined. `id` finds their public file with `companyWithId`. */
  companies: [
    { id: "quillbrook", name: "Quillbrook Home Loans", page: origins.lender, kind: "a lender", invented: true },
    { id: "wrenfield", name: "Wrenfield Staffing", page: origins.agency, kind: "a job agency", invented: true },
  ],
  witnesses: [
    { name: "Fernleigh Library", page: origins.library },
    { name: "The Dockside Courier", page: origins.courier },
    { name: "Borrowers' Table", page: origins.borrowers },
  ],
};
