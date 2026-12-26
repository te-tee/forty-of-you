import { origins } from "@forty/agent-site/origins";

/** What this site does and does not do, on the page and to agents. */
export const ABOUT = {
  does: [
    "Reads what you write in your own words, picks what to test, and shows which of your words that rests on.",
    "Shows what a company's AI would have answered if things had been different: first who you are, then what you ask for.",
    "Checks in your browser that the answers come from the same AI that wrote your decision letter.",
    "Gives you one small file that lets anyone check those answers again, without asking the company.",
    "Writes a letter to any real company whose AI said no to you, and names the rule that helps where you live.",
  ],
  doesNot: [
    "It never says that a company or a decision was fair or unfair.",
    "It works for small scoring models only, not for chat AIs.",
    "The company has to join. If it refuses, the page can only write the request letter.",
  ],
  /**
   * The companies that have joined. `id` finds their public file with `companyWithId`, `about` is what they decide on,
   * and `asks` names the forty versions that change what someone wants from them.
   */
  companies: [
    { id: "quillbrook", name: "Quillbrook Home Loans", page: origins.lender, kind: "a lender", about: "loan" as const, asks: "what you ask for", invented: true },
    { id: "wrenfield", name: "Wrenfield Staffing", page: origins.agency, kind: "a job agency", about: "job" as const, asks: "what you send", invented: true },
  ],
  /**
   * Dated copies of the witnesses' lists that somebody outside this team keeps, such as the Internet Archive. The proof
   * panel names them. Empty until there is one.
   */
  outside: [] as { name: string; page: string; since: string }[],
  witnesses: [
    { name: "Fernleigh Library", page: origins.library },
    { name: "The Dockside Courier", page: origins.courier },
    { name: "Borrowers' Table", page: origins.borrowers },
  ],
};

/** What this letter's two sets of forty are about. A job is not asked for, an application is sent. */
export const roundsOf = (company: string) => ({ who: "who you are", ask: ABOUT.companies.find(({ name }) => name === company)!.asks });
