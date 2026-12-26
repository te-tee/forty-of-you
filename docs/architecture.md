# How it is put together

## Six sites, because one would not be enough

```mermaid
flowchart LR
  V["Your browser<br>on Forty of You"]
  L["A company<br>Quillbrook Home Loans or Wrenfield Staffing<br>both invented, hidden AI"]
  W1["Fernleigh Library"]
  W2["The Dockside Courier"]
  W3["Borrowers' Table"]
  L -. "lodges a sealed fingerprint<br>before anyone applies" .-> W1 & W2 & W3
  L -- "signed decision letter" --> V
  V -- "forty versions of you" --> L
  L -- "forty answers and one proof" --> V
  W1 & W2 & W3 -- "the fingerprint they hold" --> V
```

A company cannot vouch for itself. If its own page said "this is the same AI", it could simply
say so. So the check runs on a site the company does not control, and the fingerprint comes from three
others. In this demo one team runs all six, and the pages say so.

## Asking, step by step

[`apps/forty/src/check/ask.ts`](../apps/forty/src/check/ask.ts) does this in the visitor's browser, in this order.
It stops at the first check that fails, and then it shows no answers at all.

1. **The letter.** The three witnesses also hold the key the company signs with. The signature must fit the letter.
   Until it does, nothing is sent to the company.
2. **The seal.** Every witness that answers must hold the fingerprint on the letter, from before the letter was
   written. At least two must answer.
3. **About you.** The browser turns the form into numbers itself, and compares them with what the AI read.
4. **The proof.** One proof covers your row and the eighty versions this browser made.
5. **The same answer.** The first of the 81 answers is the one in the letter.

A site that is down is never blamed: the page says that it learned nothing about the AI.

## The agents

Each site publishes its own agent network, and the organisers' runtime runs it in the visitor's browser
on the visitor's own AI key.

| Site | Agents | What they can do |
| --- | --- | --- |
| Forty of You | `guide`, `test_picker`, `letter_reader`, `clerk`, `messenger` | Read what you write and choose what to test, read a real company's letter and fill in the one back, fill in your own form from your words, take the letter to the company once you press, ask the three witnesses, explain the result, and write the request letter |
| Each company | `desk` | Say what its AI reads and how to check a letter, and have its server answer about a letter it wrote |
| Each witness | `keeper` | Say which fingerprints it holds and since when |

**Without a key** the same networks still run. [`packages/keyless`](../packages/keyless) stands in for the AI model
only: plain rules read the request and choose the next tool, and the organisers' runtime does everything else,
such as the tools, the limits and asking before a partner is contacted. It understands simple sentences, and says
so when it does not understand. A visitor's own key and model always take over. A visitor can also let
[the AI built into their own browser](real-ai.md) play the agents, without a key.

Sending a form and asking a company are marked irreversible, so an agent can never send anything without the visitor's press.

### An agent chooses, and plain code holds it to your words

What you write on the first page goes to `test_picker`, and a letter you paste goes to `letter_reader`. Each hands in what it
chose, with a quote from your words for every choice. The page's own code refuses a quote that isn't there, a fact that isn't on
the form and a sentence that judges, and says why, so that the agent can try again. [How often a real model picks
right](real-ai.md) can be measured on [a page of its own](https://forty-of-you.vercel.app/#ai-test).

### Pressing "Ask" sends the agents

Nothing is sent before the press, and the page says who gets what. Then the page gives its own agents two errands
([`asker.ts`](../apps/forty/src/check/asker.ts), [`errands.ts`](../packages/agent-site/client/errands.ts)):

1. The guide asks the three witnesses' agents which fingerprints they hold for the company. The browser checks the letter's
   signature and the seal against what each site handed back.
2. Only then `messenger` takes the letter and the eighty versions to the company's `desk`. The desk's agent calls its own
   site's `answer_letter`, which has the company's server answer and prove.

What they say shows on the page as it comes in, and "What the agents said" in the proof panel keeps all of it. Each site's
agent runs from the network that site publishes, and acts through that site's own bridge.

**No AI model ever reads the signed letter, the answers or the proof on their way.** They travel as the runtime's private context (`sly_data`),
beside the words. The networks say who may pass them on: `messenger` alone may hand the letter to another site, so the
witnesses never get it. What a site hands back is kept under the address it came from, so one site can't speak for another.

The agents carry, and plain code decides. No agent ever computes, reports or judges a check: a changed answer is caught
whoever carried it, and there is a test for that. When an agent brings nothing back in time, the page asks that site by
itself, and shows no words that nobody said.

## How a site is built

`packages/agent-site` is a Vite plugin. For each app it:

1. copies the organisers' runtime, unchanged, into the site;
2. fills in the partner addresses from [`origins.json`](../origins.json), for this computer or for the live sites;
3. runs the organisers' `build_network.mjs`, which validates the network and writes the published files. An
   invalid network stops the build.

The page and the agent's actions import the same modules, so an agent can only do what the page does.

## One file describes a company

[`quillbrook.json`](../packages/protocol/src/companies/quillbrook.json) and
[`wrenfield.json`](../packages/protocol/src/companies/wrenfield.json) say which questions a form asks, what else each
answer could be, how a form becomes the 28 numbers the AI reads, and how the forty are laid out. Nothing else in the
code knows what a loan or a job is, apart from the plain rules that stand in for an AI model.

The browser and the company's server each read that file with their own code, in TypeScript and in Rust.
240 forms per company, in `recipe.examples.json`, keep the two equal, and your browser checks it again on every letter.

## A company's server

One small Rust library, [`proof/company`](../proof/company/src/lib.rs), serves every company. It decides and signs a
letter, and later proves what the same AI answers for eighty versions of it. Both share one address, `/api/ask`, so the
prover is ready by the time someone has read their letter. It keeps nothing: the signed letter carries all it needs.

A company's secret (its AIs, their salts and the signing key) is one environment variable: `QUILLBROOK_SECRET` and
`WRENFIELD_SECRET`. Locally and in tests they run [test](../apps/lender/test/README.md) [AIs](../apps/agency/test/README.md)
whose secrets are public.

## Security

- The visitor's key goes only to the AI provider they choose. The organisers' check confirms it.
- A strict security policy on every page: no outside scripts, no inline scripts, Trusted Types on.
- Only `/bridge/` can be framed, because other agent sites load it to read what a site shares.
- A company answers only letters it signed, and each of them a few times a day. Only the made-up companies decide about
  anyone who writes, and cheat when they are asked to.
- Sites share only reads with other agents, and only what their public page already shows.

The headers live in [`scripts/hosting.mjs`](../scripts/hosting.mjs). The local server sends the same ones.
