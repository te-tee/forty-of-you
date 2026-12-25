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
| Letter | `Letter`, `SAMPLES`, `Company` | The signed decision on a sheet of paper. Four people to pick from, a link to what the earlier AI said, and your own letter |
| Worry | `WorryBox`, on the letter's screen | One box for plain words, and a few ready worries to press |
| Your own case | `OwnCase` from `ownCase.ts` | The form of a loan or a job on the company's paper, filled in to start with. See below |
| Before sending | `DraftSet` for each set, `ABOUT.witnesses` | What will leave the browser, and to whom. Nothing is sent before the press |
| Asking | `CheckStep[]`, `Said[]` | The letter folds and is cut into paper people while the other sites' agents answer and five checks finish |
| Forty, who you are | `FortyResult` with `set: "who"` | Forty paper people in four rows, you first. A yes has its arms up |
| Forty, what you ask for | `FortyResult` with `set: "ask"` | Forty requests. `nearest` is the smallest change that would have been a yes |
| How we know | `CheckStep[]`, `Crossing[]`, times | The proof, one press away from the result, never in the way |
| What next | `Report` | One main button and at most one other: the second round, a letter back, or the request letter |
| A letter back | `Reply` from `replyLetter.ts` | A letter to the company with all forty answers, to copy or print. The visitor sends it |

The forty always come in **four rows of ten**. `rows[2]` says what `versions[20]` to `versions[29]` have in
common, such as "If your origin were different". Each version has a short `title` ("A woman, 58"), and a `say`
that finishes a sentence starting with "If" ("you were a woman of 58"). The first of each row changes one thing only, except in the last ask row.

`apps/forty/src/journey.ts` holds where the visitor is: `openLetter`, `openOwn`, `prepare`, `send` and `backToLetter` move
it on, and `apps/forty/src/screens/` draws every step and ending, one file for each. **Keep the `data-do`, `data-letter` and
`data-result` marks**: `npm run journey` walks the page by them, on phone and computer and by keyboard with less motion.

| Piece | Where | What it does |
| --- | --- | --- |
| The paper people | `packages/ui/src/paper/` | Shapes, folding and cutting, drawn on a canvas. `Crowd` plays the way from the letter to the forty, and `Frieze` is the chain along the foot of a page |
| A fingerprint | `Weave` in `packages/ui` | The pattern of an AI, made from its fingerprint alone. The same AI has the same pattern on all six sites |
| The proof | `screens/ProofPanel.tsx` | Two halves of one figure that fit, or don't. The five ways to answer (`rehearse-…`) are here |
| The worry | `screens/WorryBox.tsx` | One line for plain words, and three ready worries. What the guide answers appears in `[data-said]`, and stays there when the page moves on to the versions. Words it cannot place, and a worry about something the page leaves as it is ("my income"), move on too, with every fact taking its turn |
| The answer to a worry | `FortyResult.worry` | Such as "All 10 versions with a different origin got the same answer as you." It stands right under the headline |
| A real letter | `screens/RequestScreen.tsx`, `rights.ts`, `requestLetter.ts`, `realLetter.words.ts` | The letter to any company, for seven places and five kinds of decision. `rights.ts` holds every rule it can name, with the page we read it on, what it gives and by when. `realLetter.words.ts` has the page in German, Spanish and French, and the letter in the languages it can go out in. `/#real-letter` opens it straight away |
| Checking a file | `screens/CheckScreen.tsx`, `proofCheck.ts` | Whoever gets a proof file checks it here, by choosing it or dropping it on the page. `/#check` opens it straight away |
| Kenya's story | `story.ts`, `screens/Story.tsx` | "Play it for me": a list of scenes, each with what it waits for, what it says and what it presses. It uses the page's own buttons, so it always shows what the page really does |
| Why it matters | `screens/WhyItMatters.tsx`, `measured.ts` | What asking about everyone showed, read from the training reports in `model/` when the page is built, and how many people get such answers |

A person who asks for less motion gets every step as a still picture, and nothing waits for an animation.

`Report.outcome` has three other endings, and each needs its own screen:

- `caught`: a check failed, such as the company answering with a kinder AI. No forty are shown.
- `refused`: the company would not answer. The request letter is the way on.
- `unreachable`: a site is down, or this letter has had its 12 questions for the day, and then the headline says that. Say
  that this shows nothing about the AI.

## Two companies

`companyCalled(letter.company)` or `companyWithId(application.company)` gives a `Company`: everything its form and its
letter say. The screens take their words from it through [`phrases.ts`](../packages/protocol/src/phrases.ts), so that a
loan and a job both read right:

| Function | Gives |
| --- | --- |
| `askedOn` | "You asked for $306,000 to buy a home for $360,000.", with the answers apart so that they can be marked |
| `linesOn`, `wondersOn` | The lines of the letter about the person, and what the paper people wonder about each |
| `worriesFor` | Three worries to press |
| `rowNames`, `youIn` | The names of the four rows, and "Man, 38" or "Kenya" under "You" |
| `wantedBy` | What a version asks for, for a letter back |

No screen should name a loan, a home or a job itself.

| Company | `id` | Asks about |
| --- | --- | --- |
| Quillbrook Home Loans | `quillbrook` | A loan: 25 questions, sex, origin and age among them |
| Wrenfield Staffing | `wrenfield` | A job: 14 questions. No sex, origin or age, only a **first name** |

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

`screens/CaseScreen.tsx` draws the form from `company.fields`, in order, and `screens/FormField.tsx` draws one question.
A company that joins needs no new screen. Every field has `id`, `label`, and sometimes a `hint`:

| `field.kind` | Value | Drawn as |
| --- | --- | --- |
| `number` | whole number | A box with `$` or `years`. With `names`, a list of those names instead |
| `yes-no` | `true` or `false` | Two answers side by side: `yes.label` and `no.label` |
| `choice` | an option's `id` | Side by side up to three `options`, and a list to pick from beyond that |

- The questions with `first: true` show at once (8 for the loan, 6 for the job). The rest are behind one press, already
  filled in, and open by themselves when one of them needs another look.
- "Your own" in the letter tabs opens this form. `WhoDecided` asks what it is about, and "A letter from a real company"
  there opens the request letter, which works with any company.
- What someone fills in stays in `App.tsx` while they look at something else, and never leaves the page before the press.
  "Change your answers" under their letter opens the form again as they sent it.
- `npm run journey` finds a question by `data-field`, with the name on the letter under `person`.
- With an AI key, the guide can fill in this form from plain words. It asks before it sends.

## Results every set can have

Each of these has its screen. The first one is the one an honest demo shows most.

| Set | Outcome | Headline |
| --- | --- | --- |
| who | `nothing-changed` | Who you are changed nothing. |
| who | `changed`, by one change alone | If you were White, it would have been a yes. `detail`: Nothing else was changed in that one. In all, 23 of the 40 got a different answer. |
| who | `changed`, only by several together | 4 of the 40 got a different answer. |
| ask | `changed`, letter says no | If you asked for $278,000, it would have been a yes. `detail`: No smaller change here would have been enough. |
| ask | `nothing-changed` | Nothing here would have changed the answer. |
| ask | `changed`, letter says yes | Some other requests would have been a no. |

A letter can also say yes. Then a different answer is a no.

The five sample letters end in each of these ways: Kenya, whose first name alone decides, Noor by today's AI, Noor by
the earlier AI (the same form, word for word), Sam with a yes, and Robin, for whom nothing here helps.

## Rules

- The words **fair** and **unfair** never appear in a result.
- Yes and no are never told apart by colour alone.
- A paper person says only what is on the form, in words. No faces, skin tones or stereotypes.
- Yes is a patterned green back with the arms up, no is plain white paper with the hands linked. The word stands under each.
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
