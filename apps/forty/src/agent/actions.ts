import { NO_INPUT, type SiteAction } from "@forty/agent-site/actions";
import {
  factsOf,
  LIMITS,
  MOST_WORRIES,
  NEIGHBOURHOODS,
  ORIGINS,
  WHO_FACTS,
  WORK,
  type FortyResult,
  type WhoFact,
  type Wish,
} from "@forty/protocol";
import { ABOUT } from "../about.ts";
import { currentJourney, prepare, send } from "../journey.ts";
import { PLACES, requestLetter, type PlaceId } from "../requestLetter.ts";
import { openRequest } from "../request.ts";

const refuse = (reason: string) => ({ ok: false, reason });

export const readAbout: SiteAction = {
  name: "read_about",
  description:
    "Read what this site does, what it cannot do, and the names and pages of the lender and the three witnesses. Call it before you describe the site or name a partner.",
  effect: "read",
  inputSchema: NO_INPUT,
  execute: () => ABOUT,
};

const ALSO_CALLED: Record<WhoFact, string> = {
  age: "How old someone is. The lender only asks whether it is over 35.",
  married: "Married or not.",
  dependants: "Children and others who depend on them.",
  sex: "Woman or man. The form knows no other answer.",
  origin: `One of ${ORIGINS.join(", ")}. The real loan data names no others.`,
  neighbourhood: `Where they live. It can stand in for origin. One of ${NEIGHBOURHOODS.map(({ label }) => label).join(", ")}.`,
  work: `Their line of work. One of ${WORK.map(({ label }) => label).join(", ")}.`,
  selfEmployed: "Working for themselves.",
  college: "Schooling after high school.",
};

export const listChangeableFacts: SiteAction = {
  name: "list_changeable_facts",
  description:
    "List the facts that can be changed to see whether the answer changes, with their ids: who someone is, and what they ask for. Call it before website_choose_worry.",
  effect: "read",
  inputSchema: NO_INPUT,
  execute: () => ({
    who: WHO_FACTS.map((id) => ({ id, means: ALSO_CALLED[id] })),
    ask: {
      amount: "The loan in dollars.",
      price: "The price of the home in dollars.",
      years: `Years to pay it back, ${LIMITS.years.join(" to ")}.`,
      fixedRate: "A fixed interest rate, or one that can change.",
      insured: "Mortgage insurance.",
      cosigner: "Someone else signs too.",
    },
    notOnTheForm: "Anything else, such as a name, an accent, a disability or a career break, is not on this lender's form.",
  }),
};

export const readPage: SiteAction = {
  name: "read_page",
  description:
    "Read where the visitor is on this page: the decision letter that is open, and the checked result once there is one. Call it before you speak about their letter or a result.",
  effect: "read",
  inputSchema: NO_INPUT,
  execute: () => {
    const journey = currentJourney();
    const { letter } = journey;
    const open = letter && {
      person: letter.person,
      company: letter.company,
      answer: letter.answer,
      decidedBy: letter.ai,
      facts: factsOf(letter.form).map(({ id, label, value }) => ({ id, label, value })),
    };
    if (journey.at !== "result") return { at: journey.at, letter: open, result: null };
    const { report } = journey;
    if (report.outcome !== "checked") {
      return { at: "result", letter: open, result: { outcome: report.outcome, headline: report.headline } };
    }
    return { at: "result", letter: open, result: { outcome: "checked", who: summary(report.who), ask: summary(report.ask) } };
  },
};

const summary = ({ headline, detail, worry, different, nearest }: FortyResult) => ({
  headline,
  ...(detail && { detail }),
  ...(worry && { aboutTheirWorry: worry }),
  differentAnswers: `${different} of 40`,
  ...(nearest && { smallestChangeThatWorked: nearest.title }),
});

const wholeDollars = ([minimum, maximum]: readonly [number, number]) => ({ type: "integer", minimum, maximum });

export const chooseWorry: SiteAction = {
  name: "choose_worry",
  description:
    "Put what the visitor is worried about first among the versions, and show them on the page. Give the fact ids for who they are, and exact values for what they would ask for instead. Nothing leaves the browser.",
  effect: "write",
  inputSchema: {
    type: "object",
    properties: {
      facts: {
        type: "array",
        items: { type: "string", enum: WHO_FACTS },
        maxItems: MOST_WORRIES,
        description: "The facts about who they are that worry them. Empty when the worry is only about what they asked for.",
      },
      amount: { ...wholeDollars(LIMITS.amount), description: "Another loan, in dollars." },
      price: { ...wholeDollars(LIMITS.price), description: "Another price of the home, in dollars." },
      years: { ...wholeDollars(LIMITS.years), description: "Another number of years." },
      fixedRate: { type: "boolean" },
      insured: { type: "boolean" },
      cosigner: { type: "boolean" },
    },
    additionalProperties: false,
  },
  execute: ({ facts = [], ...wish }: { facts?: WhoFact[] } & Wish) => {
    const journey = currentJourney();
    if (!journey.letter) return refuse("No letter is open yet. The visitor picks one on the page.");
    if (journey.at === "asking") return refuse("The lender is being asked right now. Wait for the result.");
    if (!facts.length && !Object.keys(wish).length) return refuse("Name at least one fact or one thing to ask for.");
    prepare({ facts, wish });
    const next = currentJourney();
    if (next.at !== "send") return refuse("The versions could not be made.");
    const { who, ask } = next.sets;
    return {
      ok: true,
      firstRows: [facts.length ? who : null, Object.keys(wish).length ? ask : null].flatMap((set) => {
        const at = set ? Math.max(0, set.drafts.findIndex(({ wished }) => wished)) : 0;
        const row = set?.rows[Math.floor(at / 10)];
        return set && row ? [{ lead: row.lead, versions: set.drafts.slice(Math.floor(at / 10) * 10).slice(0, 3).map(({ title }) => title) }] : [];
      }),
      next: "Nothing has been sent. The visitor can press the button on the page, or you can call website_ask_lender.",
    };
  },
};

export const askLender: SiteAction = {
  name: "ask_lender",
  description:
    "Send the letter and the eighty versions on the page to the lender, and check its answers. The visitor confirms first, because it cannot be taken back. Returns the checked result.",
  effect: "irreversible",
  inputSchema: NO_INPUT,
  execute: async () => {
    if (!currentJourney().letter) return refuse("No letter is open yet. The visitor picks one on the page.");
    if (currentJourney().at === "asking") return refuse("The lender is already being asked.");
    if (currentJourney().at === "letter") prepare();
    await send();
    return readPage.execute({} as never);
  },
};

export const writeRequest: SiteAction = {
  name: "write_request",
  description:
    "Write a letter in which the visitor asks a company these questions directly. Use it when a company refuses or has not joined. It only appears on the page, and nothing is sent.",
  effect: "write",
  inputSchema: {
    type: "object",
    properties: {
      place: { type: "string", enum: Object.keys(PLACES), description: "Where the visitor lives. Ask when you do not know." },
      company: { type: "string", maxLength: 80, description: "The company's name, if it is not the one on the open letter." },
    },
    required: ["place"],
    additionalProperties: false,
  },
  execute: ({ place, company }: { place: PlaceId; company?: string }) => {
    const request = openRequest(place, company);
    return { ok: true, text: requestLetter(request), note: "It is on the page. The visitor sends it themselves. It is not legal advice." };
  },
};
