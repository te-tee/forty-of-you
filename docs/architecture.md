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
| Forty of You | `guide`, `twin_maker`, `clerk` | Turn a worry into the versions that answer it, fill in your own form from your words, ask the company once you confirm, explain the result, write the request letter, and call the five partners |
| Each company | `desk` | Say what its AI reads and how to check a letter |
| Each witness | `keeper` | Say which fingerprints it holds and since when |

**Without a key** the same networks still run. [`packages/keyless`](../packages/keyless) stands in for the AI model
only: plain rules read the request and choose the next tool, and the organisers' runtime does everything else,
such as the tools, the limits and asking before a partner is contacted. It understands simple sentences, and says
so when it does not understand. A visitor's own key and model always take over.

Sending a form and asking a company are marked irreversible, so an agent can never send anything without the visitor's press.

The agents talk, and plain code decides. No agent ever computes, reports or judges a check.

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
