# What the design can build on

This page is the agreement between the design and the build. The types are in
[`types.ts`](../packages/protocol/src/types.ts) and [`company.ts`](../packages/protocol/src/company.ts), both in
`packages/protocol/src/`. A change here changes both.

## Where things live

```
apps/
  forty/                the visitor's site
  lender/ agency/       the two invented companies: their words in desk.json, and their server
  library/ courier/ borrowers/   the three witnesses: a name, a colour and a list each
packages/
  ui/                   design: tokens, styles, components, motion
  protocol/             the data between the sites and into the screens
  agent-site/           turns an app into an agentic website, and starts the runtime
  witness/              the page all three witnesses share
  desk/                 the page both companies share
vendor/agentic-web/     the organisers' runtime and check, copied unchanged
```

**The design owns `packages/ui/`.** Everything a screen looks like goes there: tokens as CSS
variables, plain CSS, and React 19 components with typed props and no data fetching. The apps
import `@forty/ui` and `@forty/ui/styles.css`, so replacing what is inside changes all six sites.

## The journey, screen by screen

| Screen | Gets | Shows |
| --- | --- | --- |
| Letter | `Letter`, `SAMPLES`, `Company` | The signed decision, large. Five samples to pick from, and your own case |
| Your own case | `Company`, `Form` | The form of a loan or a job, filled in to start with. See below |
| Worry | `WorryBox`, on the letter's screen | One box for plain words, and a few ready worries to press |
| Before sending | `DraftSet` for each set, `partiesFor(application)` | What will leave the browser, and to whom. Nothing is sent before the press |
| Asking | `CheckStep[]` | Five checks finishing one after another, in about 2 to 5 seconds |
| Forty, who you are | `FortyResult` with `set: "who"` | Forty faces, you in the middle. The big moment |
| Forty, what you ask for | `FortyResult` with `set: "ask"` | Forty requests. `nearest` is the smallest change that would have been a yes |
| How we know | `CheckStep[]`, `Crossing[]`, times | The proof, one press away from the result, never in the way |
| What next | `Report` | The request letter, or what to ask for next time |

The forty always come in **four rows of ten**. `rows[2]` says what `versions[20]` to `versions[29]` have in
common, such as "If your origin were different". Each version has a short `title` ("A woman, 58"), and a `say`
that finishes a sentence starting with "If" ("you were a woman of 58"). The first of each row changes one thing only, except in the last ask row.

`apps/forty/src/journey.ts` holds where the visitor is: `openLetter`, `openOwn`, `prepare` and `send` move it on, and
`apps/forty/src/screens.tsx` draws every step and ending plainly. **Restyle or replace the screens, and keep the
`data-do` and `data-result` marks**: `npm run journey` walks the page by them.

Three more pieces, all plain for now:

- `WorryBox.tsx`: one line for plain words, and four ready worries from `company.worries`. What the guide answers appears in `[data-said]`,
  and stays there when the page moves on to the versions.
- `FortyResult.worry`: the answer to that worry, such as "All 10 versions with a different origin got the same answer
  as you." When it is there, it matters more than the headline.
- `RequestLetter.tsx`: the letter to a company that will not answer, for three places.

`Report.outcome` has three other endings, and each needs its own screen:

- `caught`: a check failed, such as the company answering with a kinder AI. No forty are shown.
- `refused`: the company would not answer. The request letter is the way on.
- `unreachable`: a site is down. Say that this shows nothing about the AI.

## Two companies

`companyCalled(letter.company)` or `companyWithId(application.company)` gives a `Company`: everything its form and its
letter say. Take the words from there, so that a loan and a job both read right:

- `company.answers[letter.answer]`: "We cannot offer you this loan." or "We will not take your application further."
- `company.ais[letter.ai]`: what the AI that decided reads.
- `company.worries`: four worries to press.

| Company | `id` | Asks about |
| --- | --- | --- |
| Quillbrook Home Loans | `quillbrook` | A loan: 25 questions, sex, origin and age among them |
| Wrenfield Staffing | `wrenfield` | A job: 14 questions. No sex, origin or age, only a **first name** |

**A `Look` may be partly empty.** `look.age` is `null` for every Wrenfield version, because its form never asks. Draw a
face without a hint of age then. `look.sex` and `look.origin` are what the study's names stood for.

Kenya's letter from Wrenfield is the strongest picture we have: in the first set, the row of names like Emily turns
to yes, so does the row of names like Greg, and the rows of names like Lakisha and Jamal stay a no.

## Your own case

```ts
const company = companyWithId("quillbrook");
const form = startingForm(company);              // a sample's answers, to change
const problems = await openOwn(company.id, person, form);
```

`openOwn` checks the form first. If something is wrong it sends nothing and returns the problems by question id, in plain
words: `{ years: "Enter 5 years to 30 years." }`. A missing name is under `PERSON`. With no problems it sends the form,
the journey goes to `letter`, and everything after that works as for a sample. `application.id` is then `OWN`.
`problemWith(field, value)` checks one question while someone types.

Draw the form from `company.fields`, in order. Every field has `id`, `label`, and sometimes a `hint`:

| `field.kind` | Value | Has |
| --- | --- | --- |
| `number` | whole number | `min`, `max`, `unit` (`"$"`, `"years"` or `""`), and sometimes `names`: then offer those names, not a number |
| `yes-no` | `true` or `false` | `yes.label`, `no.label`: such as "Fixed" and "Can change" |
| `choice` | an option's `id` | `options`, each with a `label`. The first name has 36 |

- Twenty-five questions are too many at once. **Show the ones with `first: true`** (8 for the loan, 6 for the job), and
  keep the rest behind one press, already filled in.
- `field.group` says why it is asked: `ask`, `money`, `who` or `stand-in`.
- Say near the button that the company is invented, that the answers go to its server, and that the server keeps nothing.
- Say that a made-up name is fine. The name on the letter has no part in the decision: Wrenfield's AI reads the
  separate question "First name".
- With an AI key, the guide can fill in this form from plain words. It asks before it sends.

## Results every set can have

Design all of these. The first one is the one an honest demo shows most.

| Set | Outcome | Headline |
| --- | --- | --- |
| who | `nothing-changed` | Who you are changed nothing. |
| who | `changed` | 25 of the 40 got a different answer. `detail`: If you were White and nothing else were different, the answer would have been a yes. |
| ask | `changed`, letter says no | A smaller amount would have been a yes. |
| ask | `nothing-changed` | Nothing here would have changed the answer. |
| ask | `changed`, letter says yes | Some other requests would have been a no. |

A letter can also say yes. Then a different answer is a no.

The five sample letters end in each of these ways: Noor by today's AI, Noor by the earlier AI (the same form,
word for word), Sam with a yes, Robin, for whom nothing here helps, and Kenya, whose first name alone decides.

## Rules

- The words **fair** and **unfair** never appear in a result.
- Yes and no are never told apart by colour alone.
- A face shows only what is on the form: sex, origin and age. No stereotypes.
- The page works from 360 px wide, by keyboard, and with reduced motion.
- No outside scripts, fonts or images. The security policy blocks them, so fonts are self-hosted.
- No `innerHTML` and no `style` tags built from strings with data in them. `style` props are fine.

## The assistant

`<AgentPanel>` holds the organisers' chat. Style it with the `--ns-*` variables and rules under
`#agent-app`. Keep its `data-ns-slot` elements: the runtime fills them. If you draw your own chat
around it, the message box, send button and key field must stay visible to the organisers' check.

## Run it

```shell
npm install
npm run dev         # all six sites with live reload
npm run build && npm start   # the same sites with the headers they have when live
```

| Site | Address on this computer |
| --- | --- |
| Forty of You | http://localhost:4100 |
| Quillbrook Home Loans | http://localhost:4200 |
| Wrenfield Staffing | http://localhost:4400 |
| Fernleigh Library | http://localhost:4301 |
| The Dockside Courier | http://localhost:4302 |
| Borrowers' Table | http://localhost:4303 |
