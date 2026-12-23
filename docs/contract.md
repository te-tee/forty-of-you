# What the design can build on

This page is the agreement between the design and the build. The types are in
[`packages/protocol/src/types.ts`](../packages/protocol/src/types.ts). A change here changes both.

## Where things live

```
apps/
  forty/                the visitor's site
  lender/               the invented lender, with the server that makes the proof
  library/ courier/ borrowers/   the three witnesses: a name, a colour and a list each
packages/
  ui/                   design: tokens, styles, components, motion
  protocol/             the data between the sites and into the screens
  agent-site/           turns an app into an agentic website, and starts the runtime
  witness/              the page all three witnesses share
vendor/agentic-web/     the organisers' runtime and check, copied unchanged
```

**The design owns `packages/ui/`.** Everything a screen looks like goes there: tokens as CSS
variables, plain CSS, and React 19 components with typed props and no data fetching. The apps
import `@forty/ui` and `@forty/ui/styles.css`, so replacing what is inside changes all five sites.

## The journey, screen by screen

| Screen | Gets | Shows |
| --- | --- | --- |
| Letter | `Letter` | The signed decision, large. Samples to pick from, or "apply yourself" |
| Worry | `Letter` | One box for plain words, and a few ready worries to press |
| Before sending | `Change[][]` for each set, `recipients` | What will leave the browser, and to whom. Nothing is sent before the press |
| Asking | `CheckStep[]` | Five checks finishing one after another, in about 2 to 5 seconds |
| Forty, who you are | `FortyResult` with `set: "who"` | Forty faces, you in the middle. The big moment |
| Forty, what you ask for | `FortyResult` with `set: "ask"` | Forty requests. `nearest` is the smallest change that would have been a yes |
| How we know | `CheckStep[]`, `Crossing[]`, times | The proof, one press away from the result, never in the way |
| What next | `Report` | The request letter, or what to ask for next time |

`Report.outcome` has three other endings, and each needs its own screen:

- `caught`: a check failed, such as the lender answering with a kinder AI. No forty are shown.
- `refused`: the company would not answer. The request letter is the way on.
- `unreachable`: a site is down. Say that this shows nothing about the AI.

## Results every set can have

Design all of these. The first one is the one an honest demo shows most.

| Set | Outcome | Headline |
| --- | --- | --- |
| who | `nothing-changed` | Who you are changed nothing. |
| who | `changed` | 14 of the 40 got a different answer. |
| ask | `changed`, letter says no | A smaller amount would have been a yes. |
| ask | `nothing-changed` | Nothing here would have changed the answer. |

A letter can also say yes. Then a different answer is a no.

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
npm run dev         # all five sites with live reload
npm run build && npm start   # the same sites with the headers they have when live
```

| Site | Address on this computer |
| --- | --- |
| Forty of You | http://localhost:4100 |
| Quillbrook Home Loans | http://localhost:4200 |
| Fernleigh Library | http://localhost:4301 |
| The Dockside Courier | http://localhost:4302 |
| Borrowers' Table | http://localhost:4303 |
