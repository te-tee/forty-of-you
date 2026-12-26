import { NO_INPUT, type SiteAction } from "@forty/agent-site/actions";
import { askFields, companyWithId, draftVersions, inWords, MOST_WORRIES, whoFields, type Field, type FortyResult } from "@forty/protocol";
import { ABOUT } from "../about.ts";
import { answersTo, describeField, readAnswers, type SaidAnswer } from "../answers.ts";
import { currentJourney, openOwn, prepare, send, startingForm } from "../journey.ts";
import { readRequest, readTests, Refusal, type SaidLeft, type SaidTest } from "../reading/plan.ts";
import { currentTask } from "../reading/task.ts";
import { requestLetter, WONDERS } from "../requestLetter.ts";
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
    "List the facts on the open letter's form that can be changed to see whether the answer changes, with their ids: who someone is, and what they ask for.",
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
  execute: readResult,
};

function readResult() {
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
}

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

const quoteOf = (of: string) => ({ type: "string", maxLength: 200, description: `A few of their own words that ${of}, copied exactly.` });
const why = { type: "string", maxLength: 300, description: "One short sentence: how these words lead to this fact. No verdict." };
const leftSchema = {
  type: "array",
  items: {
    type: "object",
    properties: { words: quoteOf("name something that cannot be tested here"), why: { ...why, description: "One short sentence: why it cannot be tested here." } },
    required: ["words", "why"],
    additionalProperties: false,
  },
  maxItems: 3,
  description: "What they wrote about that is on no fact here. Often empty.",
};

/** Runs what an agent handed in past the page's own checks. A refusal goes back to the agent with its reason. */
function checked<Plan>(read: () => Plan, land: (plan: Plan) => object) {
  try {
    return land(read());
  } catch (problem) {
    if (!(problem instanceof Refusal)) throw problem;
    currentTask()?.onRefusal?.(problem.message);
    return refuse(problem.message);
  }
}

const NOTHING_WRITTEN = refuse("The visitor has written nothing yet.");

export const readWorry: SiteAction = {
  name: "read_worry",
  description:
    "Read what the visitor wrote about the open decision letter, and every fact on its form that can be tested, with the value it has now. Call it first.",
  effect: "read",
  inputSchema: NO_INPUT,
  execute: () => {
    const task = currentTask();
    if (!task?.worry) return task ? refuse("No letter is open yet. The visitor picks one on the page.") : NOTHING_WRITTEN;
    const { company, form, answer, at } = task.worry;
    const facts = whoFields(company);
    const now = (field: Field) => inWords(field, form[field.id]);
    return {
      theyWrote: task.words,
      letter: `${company.name} said ${answer} to a ${company.application}.`,
      page: at,
      facts: facts.map((field) => ({ fact: field.id, means: field.label, now: now(field) })),
      requests: askFields(company)
        .filter(({ id }) => !facts.some((field) => field.id === id))
        .map((field) => ({ fact: field.id, means: field.label, now: now(field), value: answersTo(field) })),
      notHere: `The form asks more, such as money or past jobs, but only the facts and requests above can be tested. ${company.name} knows nothing that is not on its form.`,
    };
  },
};

export const chooseTests: SiteAction = {
  name: "choose_tests",
  description:
    "Hand in what to test first, each with the visitor's own words that it rests on. The page checks every quote and says what to correct. It then shows the versions. Nothing leaves the browser. With no tests, every fact gets its turn.",
  effect: "write",
  inputSchema: {
    type: "object",
    properties: {
      tests: {
        type: "array",
        items: {
          type: "object",
          properties: {
            fact: { type: "string", maxLength: 60, description: "The id of a fact or a request from website_read_worry." },
            words: quoteOf("point to it"),
            why,
            value: { type: "string", maxLength: 60, description: "Only for a request: what they would have asked for instead, such as 280000 or yes." },
          },
          required: ["fact", "words", "why"],
          additionalProperties: false,
        },
        maxItems: 2 * MOST_WORRIES,
        description: `What their words point to most clearly, ${MOST_WORRIES} at most. Empty when they point to nothing on the list.`,
      },
      leftOut: leftSchema,
    },
    required: ["tests"],
    additionalProperties: false,
  },
  execute: ({ tests, leftOut = [] }: { tests: SaidTest[]; leftOut?: SaidLeft[] }) => {
    const task = currentTask();
    if (!task?.worry) return NOTHING_WRITTEN;
    if (task.worry.at === "asking") return refuse("The company is being asked right now. Wait for the result.");
    const { company, form, answer, land } = task.worry;
    return checked(
      () => readTests(task, tests, leftOut),
      (plan) => {
        const { who, ask } = draftVersions(company, form, answer, plan.worry);
        // The clearest three: the first ten that change only one thing, if there are any.
        const alone = who.drafts.slice(0, 10).filter(({ changes }) => changes.length === 1);
        land(plan);
        return {
          ok: true,
          first: {
            who: plan.worry.facts.length ? (alone.length ? alone : who.drafts).slice(0, 3).map(({ title }) => title) : [],
            ask: ask.drafts.filter(({ wished }) => wished).map(({ title }) => title),
          },
          next: "Done. The versions are on the page, and nothing has been sent. Do not call it again.",
        };
      },
    );
  },
};

export const readLetter: SiteAction = {
  name: "read_letter",
  description: "Read the letter from a real company that the visitor pasted, or what they say about it. Call it first.",
  effect: "read",
  inputSchema: NO_INPUT,
  execute: () => {
    const task = currentTask();
    if (!task?.letter) return NOTHING_WRITTEN;
    return { theyWrote: task.words, kinds: Object.entries(ABOUTS).map(([id, name]) => ({ about: id, means: name })), facts: WONDERS };
  },
};

export const fillRequest: SiteAction = {
  name: "fill_request",
  description:
    "Hand in what the letter to that company needs: what it was about, who wrote, the reason they gave, and the facts to ask about. The page checks every quote and says what to correct. Nothing is sent.",
  effect: "write",
  inputSchema: {
    type: "object",
    properties: {
      about: { type: "string", maxLength: 40, description: `What was decided: ${Object.keys(ABOUTS).join(", ")}.` },
      company: { type: "string", maxLength: 80, description: "Who wrote the letter, as it is written there. Empty when it is not there." },
      reason: { type: "string", maxLength: 300, description: "The words in which the company gives its reason, copied exactly. Empty when it gives none." },
      tests: {
        type: "array",
        items: {
          type: "object",
          properties: { fact: { type: "string", maxLength: 40, description: `One of: ${WONDERS.join(", ")}.` }, words: quoteOf("point to it"), why },
          required: ["fact", "words", "why"],
          additionalProperties: false,
        },
        maxItems: MOST_WORRIES + 2,
        description: "The facts about the person that they wonder about. Empty when they name none.",
      },
    },
    required: ["about", "tests"],
    additionalProperties: false,
  },
  execute: (said: { about: string; company?: string; reason?: string; tests: SaidTest[] }) => {
    const task = currentTask();
    if (!task?.letter) return NOTHING_WRITTEN;
    const { land } = task.letter;
    return checked(
      () => readRequest(task, said),
      (plan) => {
        land(plan);
        return { ok: true, next: "Done. The letter on the page is filled in, and nothing has been sent. Do not call it again." };
      },
    );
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
    return readResult();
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
