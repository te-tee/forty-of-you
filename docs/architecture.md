# How it is put together

## Five sites, because one would not be enough

```mermaid
flowchart LR
  V["Your browser<br>on Forty of You"]
  L["Quillbrook Home Loans<br>invented lender, hidden AI"]
  W1["Fernleigh Library"]
  W2["The Dockside Courier"]
  W3["Borrowers' Table"]
  L -. "lodges a sealed fingerprint<br>before anyone applies" .-> W1 & W2 & W3
  L -- "signed decision letter" --> V
  V -- "forty versions of you" --> L
  L -- "forty answers and one proof" --> V
  W1 & W2 & W3 -- "the fingerprint they hold" --> V
```

A company cannot vouch for itself. If the lender's own page said "this is the same AI", it could simply
say so. So the check runs on a site the lender does not control, and the fingerprint comes from three
others. In this demo one team runs all five, and the pages say so.

## Asking, step by step

[`apps/forty/src/check/ask.ts`](../apps/forty/src/check/ask.ts) does this in the visitor's browser, in this order.
It stops at the first check that fails, and then it shows no answers at all.

1. **The letter.** The three witnesses also hold the key the lender signs with. The signature must fit the letter.
   Until it does, nothing is sent to the lender.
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
| Forty of You | `guide`, `twin_maker` | Turn a worry into the versions that answer it, ask the lender once you confirm, explain the result, write the request letter, and call the four partners |
| Quillbrook | `desk` | Say what its AI reads and how to check a letter |
| Each witness | `keeper` | Say which fingerprints it holds and since when |

**Without a key** the same networks still run. [`packages/keyless`](../packages/keyless) stands in for the AI model
only: plain rules read the request and choose the next tool, and the organisers' runtime does everything else,
such as the tools, the limits and asking before a partner is contacted. It understands simple sentences, and says
so when it does not understand. A visitor's own key and model always take over.

Asking the lender is marked irreversible, so an agent can never send anything without the visitor's press.

The agents talk, and plain code decides. No agent ever computes, reports or judges a check.

## How a site is built

`packages/agent-site` is a Vite plugin. For each app it:

1. copies the organisers' runtime, unchanged, into the site;
2. fills in the partner addresses from [`origins.json`](../origins.json), for this computer or for the live sites;
3. runs the organisers' `build_network.mjs`, which validates the network and writes the published files. An
   invalid network stops the build.

The page and the agent's actions import the same modules, so an agent can only do what the page does.

## The lender's server

One small Rust program, [`apps/lender/api/lender.rs`](../apps/lender/api/lender.rs). It decides and signs a letter,
and later proves what the same AI answers for eighty versions of it. Both share one address, so the prover
is ready by the time someone has read their letter. It keeps nothing: the signed letter carries all it needs.

Its secret (the two AIs, their salts and the signing key) is one environment variable, `QUILLBROOK_SECRET`.
Locally and in tests it runs a [test lender](../apps/lender/test-lender/README.md) whose secret is public.

## Security

- The visitor's key goes only to the AI provider they choose. The organisers' check confirms it.
- A strict security policy on every page: no outside scripts, no inline scripts, Trusted Types on.
- Only `/bridge/` can be framed, because other agent sites load it to read what a site shares.
- Sites share only reads with other agents, and only what their public page already shows.

The headers live in [`scripts/hosting.mjs`](../scripts/hosting.mjs). The local server sends the same ones.
