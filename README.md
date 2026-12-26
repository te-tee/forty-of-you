# Forty of You

**See exactly what this AI would have answered if things had been different.**

**Try it: [forty-of-you.vercel.app](https://forty-of-you.vercel.app).** It needs no account and no AI key.

A company's AI turns you down. You bring its decision letter here, and forty versions of you appear:
first with a different sex, age, origin, neighbourhood or first name, then asking for something else. Each one
shows the answer the company's own AI gives, and your browser checks the proof. The company never
shows what is inside its AI.

In 2025 the EU's highest court said that a clear explanation of an automated decision may tell a person how
far "a variation in the personal data taken into account would have led to a different result"
([case C-203/22](https://curia.europa.eu/jcms/upload/docs/application/pdf/2025-02/cp250022en.pdf)). This is one
way to do that without a company giving its AI away.

Made for the [Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/), and new for it: the first
commit is from 23 December 2026. This page says only what already works.

## For judges

In a hurry? Press **Play it for me** on [the first page](https://forty-of-you.vercel.app). It plays Kenya's story on the real
site in about a minute.

| What you score | Where to look | In the code |
|---|---|---|
| **Technology** | Write something in your own words, and an agent picks what to test and shows which of your words that rests on. [How a real AI is measured at it](https://forty-of-you.vercel.app/#ai-test). Then press **Ask Wrenfield**. Four other sites' agents answer ours, and the letter, the answers and the proof travel beside their words, where no AI model reads them. Then make the company cheat, under **Checked**. | [How it is put together](docs/architecture.md), [the agents that choose](docs/real-ai.md), [the proof](docs/proof.md), [`errands.ts`](packages/agent-site/client/errands.ts), [`circuit.rs`](proof/circuit/src/circuit.rs) |
| **Design** | Kenya's forty on a phone and on a large screen. The two halves that fit, or don't. All of it works by keyboard, and with less motion. | [`packages/ui`](packages/ui) |
| **Impact** | [The letter for a real company](https://forty-of-you.vercel.app/#real-letter), today, in four languages. [What the AI did to 2,009 people](https://forty-of-you.vercel.app). [A page where anyone can check](https://forty-of-you.vercel.app/#check) the answers they are sent. | [`rights.ts`](apps/forty/src/rights.ts) with the source of every rule, [how a company joins](docs/join.md), [parts to take](#take-a-piece-of-it) |
| **Idea** | Ask the same AI again about forty versions of yourself, and get proof that it was the same AI, while it stays secret. | [`versions.ts`](packages/protocol/src/versions.ts) |

What is not finished stands under [What it does not show](docs/proof.md#what-it-does-not-show). Nobody has used this for a real
decision, and the companies are invented.

## Two minutes on the site

1. Open [forty-of-you.vercel.app](https://forty-of-you.vercel.app), press **Was it my first name?** and then
   **Ask Wrenfield**. With another first name and nothing else changed, Kenya's no becomes a yes. **Ask for a second
   look** writes the letter that says so.
2. Press **Checked** at the top to see what your browser checked, and make the company cheat to watch it get caught.
3. Go back and pick **Noor**. Who Noor is changes nothing, and a smaller loan does. Then ask the AI the lender used before.
4. [Got a real letter?](https://forty-of-you.vercel.app/#real-letter) Paste it, or say what it was about, and say where you
   live. The page writes the letter to that company, names the rule that helps, and says by when to expect an answer.
5. Press **Guide** and type "Since when has the library held the fingerprints?". The guide asks for your
   yes, then asks the library's own agent, from the library's own site.

## What works now

- Six separate sites, each with its own agents. All six are live, and everyone on them is invented:

  | Site | What it is |
  |---|---|
  | [Forty of You](https://forty-of-you.vercel.app) | The visitor's page. Start here. |
  | [Quillbrook Home Loans](https://quillbrook-home-loans.vercel.app) | A lender, with an AI that decides |
  | [Wrenfield Staffing](https://wrenfield-staffing.vercel.app) | A job agency, with an AI that decides |
  | [Fernleigh Library](https://fernleigh-library.vercel.app) | A witness: it keeps the fingerprints of the companies' AIs |
  | [The Dockside Courier](https://dockside-courier.vercel.app) | A witness |
  | [Borrowers' Table](https://borrowers-table.vercel.app) | A witness |

- Each one passes the organisers' full check in Chrome, apart from the one request to a real AI model,
  which needs a key.
- The journey from a signed decision letter to forty answers for who you are and forty for what you ask for, with
  five checks in your browser. On the live sites the answers are in and checked after about 2.7 seconds, and the
  animation shows them after about 7.5. Five letters show five different endings.
- **An agent reads your words and chooses.** Say what happened, in your own words. The agent picks what to test first, says why,
  and quotes the words it rests on. The page's own code sends back a quote that isn't in your words. Another agent reads a
  pasted letter from a real company, and fills in who wrote, their reason and what to ask them about.
- **The page says who chose.** Without a key, plain rules do, which only know some English words. With the
  [AI built into a recent Chrome](docs/real-ai.md) or your own key, a real model does.
- **A test for a real AI.** [24 questions, five times each](https://forty-of-you.vercel.app/#ai-test), with the right picks written
  down first and every run kept. Plain rules pick right in 8 of 24. No real model has been measured yet.
- **No AI key is needed.** Without one, plain rules in the page play the agents on the same agent network. With your
  own key, a real model does.
- **It helps with a real company today.** The page writes a letter to any company whose AI said no, about a loan, a job,
  a home, insurance or something else. It names the rule that holds in the EU, the UK, California, Colorado, the other US
  states or Quebec, links the page we read it on, and says plainly where we found none. The page speaks English,
  German, Spanish and French, and the letter goes out in the language the company reads.
- When the answer could change, or a person should look again, the page writes the letter back, with all forty answers.
  You send it yourself.
- **Anyone can check it later.** One file of about 10 KB holds the letter, the answers and their proof. Whoever gets it can
  check it on [a page of its own](https://forty-of-you.vercel.app/#check), without asking the company or trusting the sender.
- **Your own case.** Fill in either company's form yourself, or change a few of a sample's answers. The company's AI
  decides, and you get your own letter and your own forty.
  With an AI key, the agents can fill the form in from what you say.
- You can ask a company to cheat in three ways, or to refuse, and watch the check catch it.
- **What it shows about everyone.** Of the 2,009 applications Wrenfield's AI turned down under a name like Lakisha or
  Jamal, 565 get a yes when only the name changes. [The AIs and the proof](docs/proof.md) says how that was measured.
- **A lender**, whose AI learned from 1,984 real mortgage decisions, and **a job agency**, whose AI learned from
  4,870 applications that researchers sent to real employers under different first names. Kenya is turned down. With each
  of the 18 white names of that study and nothing else changed, the answer is a yes.
- A company joins with one public file, one secret and one line of code, and each letter may ask it 12 times a day.
  [How a company joins](docs/join.md) says what it costs and what it gives away.
- Each AI answers for 81 versions of an application and proves every answer. The proof takes about 2.3 seconds to make
  on the live servers, about one on our test computer, and 0.2 seconds to check in Chrome.
  [The AIs and the proof](docs/proof.md) has the figures and the limits.

## How it uses the open agentic web

- **Six sites, six published agent networks.** Each has its own `agent-manifest.json`, network file, runtime and origin.
  Any other agentic site can load a company's or a witness's network, and read what its public page says.
- **The agents do the asking.** Press "Ask Wrenfield", and our agents ask the three witnesses' agents, and then take your
  letter to the company's agent. You see what each of them says. The letter, the 81 answers and the proof travel beside
  their words as private context, so no AI model ever reads them, and your own browser checks what comes back.
- **They do what a page cannot.** They read a worry or a pasted letter and choose what to test, and ask any of
  the five other sites in the chat, each only after your yes. With an AI key they also fill in a form from what you say.
- **A real AI without a key.** In a recent Chrome on a capable computer, the agents can run on the
  [AI built into the browser](docs/real-ai.md). It needs no key, and what you say stays on your computer.
- **The spread is the point.** A company cannot vouch for itself, so three other sites hold its fingerprint. That
  only works on a web where separate sites can ask each other.
- **The agents talk, and plain code decides.** No model computes, reports or judges a check, so words hidden in a letter
  or in another site's answer cannot turn a failed check into a passed one.
- **Your key is yours.** It goes from your browser to the AI provider you chose, and never to one of these sites.

## Take a piece of it

Everything here is Apache 2.0, and four parts are useful without the rest:

- [**An agent network without an AI key**](docs/keyless.md): plain rules play the model, and the organisers' runtime still
  runs your published network. About 110 lines with no dependencies.
- [**The checker**](docs/proof.md): 840 KB of WebAssembly that checks in the browser what a hidden AI answered, with no
  trusted setup. It fits one kind of AI: 28 facts, 8 hidden units, one score. The circuit is in
  [`proof/circuit`](proof/circuit).
- [**The proof file checker**](packages/proof-tool): `checkProof(file)` in Node or the browser, with no dependencies. It is not
  on npm yet. `npm run package` builds it.
- [**A company's side**](docs/join.md): one public file, one secret and one line of code.

## Run it

You need Node 22 or newer, and [Rust](https://rustup.rs) for the companies' servers.

```shell
npm install
npm run companies   # builds the two companies' servers, a few minutes the first time
npm run build
npm start           # then open http://localhost:4100
```

`npm run dev` starts the same six sites with live reload. On your computer the companies run test
AIs whose secrets are public, so their fingerprints are not the live ones.

## Check it

```shell
npm run check         # types, tests and all six builds
npm run proof:test    # the circuit and the companies' server, and every way we know to cheat
npm run conformance   # the organisers' own checks, in Chrome: every site, and every partner the guide calls
npm run journey       # every letter to its ending, and every cheat caught, on phone, computer and by keyboard
                      # also what people type in a hurry, such as "bad credit"
npm run pages         # every page on phone and computer: no errors, no sideways scroll
```

The last three need Chrome 120 or newer. Set `CHROME` to its path if it isn't found. `npm run conformance -- --live` checks
the public sites instead, and GitHub does that every day.

## More

- [How it is put together](docs/architecture.md)
- [The AIs and the proof](docs/proof.md)
- [How a company joins](docs/join.md)
- [An agent network without an AI key](docs/keyless.md)
- [A real AI model, without a key](docs/real-ai.md)
- [What the design can build on](docs/contract.md)

The companies, the witnesses and every person here are invented. Code: Apache 2.0. `vendor/agentic-web`
is the organisers' runtime and check, copied unchanged from
[cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web).
