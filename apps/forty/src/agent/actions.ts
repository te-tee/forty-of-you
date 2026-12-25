import { NO_INPUT, type SiteAction } from "@forty/agent-site/actions";
import { askFields, companyWithId, MOST_WORRIES, whoFields, type FortyResult } from "@forty/protocol";
import { ABOUT } from "../about.ts";
import { describeField, readAnswers, type SaidAnswer } from "../answers.ts";
import { currentJourney, openOwn, prepare, send, startingForm } from "../journey.ts";
import { requestLetter } from "../requestLetter.ts";
import { openRequest, type RequestTo } from "../request.ts";
import { ABOUTS, PLACES, rightsFor } from "../rights.ts";

const refuse = (reason: string) => ({ ok: false, reason });
const openCompany = () => companyWithId(currentJourney().application.company);

export const readAbout: SiteAction = {
  name: "read_about",
  description:
    "Read what this site does, what it cannot do, and the names and pages of the companies and the three witnesses. Call it before you describe the site or name a partner.",
  effect: "read",
  inputSchema: NO_INPUT,
  execute: () => ABOUT,
};

export const listChangeableFacts: SiteAction = {
  name: "list_changeable_facts",
  description:
    "List the facts on the open letter's form that can be changed to see whether the answer changes, with their ids: who someone is, and what they ask for. Call it before website_choose_worry.",
  effect: "read",
  inputSchema: NO_INPUT,
  execute: () => {
    const company = openCompany();
    return {
      company: company.name,
      who: whoFields(company).map(describeField),
      ask: askFields(company).map(describeField),
      notOnTheForm: "This company's form asks nothing else about a person, so its AI never read anything else.",
    };
  },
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
      facts: letter.facts.map(({ id, label, value }) => ({ id, label, value })),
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

const answersSchema = (description: string) => ({
  type: "array",
  items: {
    type: "object",
    properties: {
      question: { type: "string", maxLength: 40, description: "The id of the question." },
      value: { type: "string", maxLength: 60, description: "The answer, as the question takes it, such as 280000, yes or Teaching." },
    },
    required: ["question", "value"],
    additionalProperties: false,
  },
  maxItems: 30,
  description,
});

export const chooseWorry: SiteAction = {
  name: "choose_worry",
  description:
    "Put what the visitor is worried about first among the versions, and show them on the page. Give the fact ids for who they are, and exact values for what they would ask for instead. With neither, every fact gets its turn. Nothing leaves the browser.",
  effect: "write",
  inputSchema: {
    type: "object",
    properties: {
      facts: {
        type: "array",
        items: { type: "string", maxLength: 40 },
        maxItems: MOST_WORRIES,
        description: "The ids of the facts about who they are that worry them. Empty when the worry is only about what they asked for.",
      },
      instead: answersSchema("What they would have asked for instead. Empty when the worry is only about who they are."),
    },
    additionalProperties: false,
  },
  execute: ({ facts = [], instead = [] }: { facts?: string[]; instead?: SaidAnswer[] }) => {
    const journey = currentJourney();
    if (!journey.letter) return refuse("No letter is open yet. The visitor picks one on the page.");
    if (journey.at === "asking") return refuse("The company is being asked right now. Wait for the result.");
    const company = openCompany();
    const known = (fields: { id: string }[], ids: string[]) => ids.find((id) => !fields.some((field) => field.id === id));
    const unknown = known(whoFields(company), facts) ?? known(askFields(company), instead.map(({ question }) => question));
    if (unknown) return refuse(`"${unknown}" is not a fact that changes on this form. Use the ids of website_list_changeable_facts.`);
    const { form: wish, problems } = readAnswers(company, instead);
    if (problems.length) return refuse(problems.join(" "));
    const { form } = journey.letter;
    if (!facts.length && instead.length && Object.entries(wish).every(([id, value]) => form[id] === value)) {
      return refuse("That is already on the form, so nothing would change.");
    }
    prepare({ facts, wish });
    const next = currentJourney();
    if (next.at !== "send") return refuse("The versions could not be made.");
    const { who, ask } = next.sets;
    // The clearest three: the first ten that change only one thing, if there are any.
    const alone = who.drafts.slice(0, 10).filter(({ changes }) => changes.length === 1);
    return {
      ok: true,
      first: {
        who: facts.length ? (alone.length ? alone : who.drafts).slice(0, 3).map(({ title }) => title) : [],
        ask: ask.drafts.filter(({ wished }) => wished).map(({ title }) => title),
      },
      next: "Nothing has been sent. The visitor can press the button on the page, or you can call website_ask_company.",
    };
  },
};

export const askCompany: SiteAction = {
  name: "ask_company",
  description:
    "Send the letter and the eighty versions on the page to the company that wrote it, and check its answers. The visitor confirms first, because it cannot be taken back. Returns the checked result.",
  effect: "irreversible",
  inputSchema: NO_INPUT,
  execute: async () => {
    if (!currentJourney().letter) return refuse("No letter is open yet. The visitor picks one on the page.");
    if (currentJourney().at === "asking") return refuse("The company is already being asked.");
    if (currentJourney().at === "letter") prepare();
    await send();
    return readPage.execute({} as never);
  },
};

const companyInput = {
  type: "string",
  enum: ABOUT.companies.map(({ id }) => id),
  description: `Which company: ${ABOUT.companies.map(({ id, name }) => `${id} is ${name}`).join(", ")}.`,
};

export const listFormQuestions: SiteAction = {
  name: "list_form_questions",
  description:
    "List every question on a company's application form, which answers each takes, and the example answer it starts with. Call it before website_apply.",
  effect: "read",
  inputSchema: { type: "object", properties: { company: companyInput }, required: ["company"], additionalProperties: false },
  execute: ({ company: id }: { company: string }) => {
    const company = companyWithId(id);
    const start = startingForm(company);
    return {
      company: company.name,
      questions: company.fields.map((field) => ({ ...describeField(field), startsAs: String(start[field.id]) })),
    };
  },
};

export const applyForThem: SiteAction = {
  name: "apply",
  description:
    "Send the visitor's own application to an invented company, and open the decision letter that comes back. Questions you leave out keep their example answer. The visitor confirms first, because their answers leave this browser.",
  effect: "irreversible",
  inputSchema: {
    type: "object",
    properties: {
      company: companyInput,
      person: { type: "string", maxLength: 60, description: "The name for the letter. It can be made up." },
      answers: answersSchema("Only what the visitor said about themselves. Never guess an answer."),
    },
    required: ["company", "person", "answers"],
    additionalProperties: false,
  },
  execute: async ({ company: id, person, answers }: { company: string; person: string; answers: SaidAnswer[] }) => {
    if (currentJourney().at === "asking") return refuse("The company is being asked right now. Wait for the result.");
    const company = companyWithId(id);
    const { form, problems } = readAnswers(company, answers);
    if (problems.length) return refuse(problems.join(" "));
    const wrong = Object.values(await openOwn(id, person, { ...startingForm(company), ...form }));
    if (wrong.length) return refuse(wrong.join(" "));
    const { letter } = currentJourney();
    if (!letter) return refuse(`${company.name} did not answer. Try again in a moment.`);
    const kept = company.fields.filter(({ id: field }) => !(field in form)).map(({ label }) => label);
    return { ok: true, answer: letter.answer, stillAsInTheExample: kept, next: "The letter is on the page. Ask what worries them about it." };
  },
};

export const writeRequest: SiteAction = {
  name: "write_request",
  description:
    "Write a letter in which the visitor asks a company these questions directly, and say which rule helps them. Use it when a company refuses, and for any real company. It only appears on the page, and nothing is sent.",
  effect: "write",
  inputSchema: {
    type: "object",
    properties: {
      place: { type: "string", enum: Object.keys(PLACES), description: "Where the visitor lives. Ask when you do not know." },
      about: { type: "string", enum: Object.keys(ABOUTS), description: "What a real company decided about." },
      company: { type: "string", maxLength: 80, description: "The company's name, if it is not the one on the open letter." },
    },
    required: ["place"],
    additionalProperties: false,
  },
  execute: (to: RequestTo) => {
    const request = openRequest(to);
    const { rules, answer, next } = rightsFor(request.place, request.about);
    return {
      ok: true,
      text: requestLetter(request),
      gives: rules.map(({ gives }) => gives),
      answerWithinDays: answer.days,
      ...(next && { ifNoAnswer: next.text }),
      note: "It is on the page. The visitor sends it themselves. It is not legal advice.",
    };
  },
};
