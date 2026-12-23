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

## The agents

Each site publishes its own agent network, and the organisers' runtime runs it in the visitor's browser
on the visitor's own AI key.

| Site | Agents | What they can do |
| --- | --- | --- |
| Forty of You | `guide`, `twin_maker` | Turn a worry into facts to change; ask the lender and the witnesses |
| Quillbrook | `desk` | Say what its AI reads and how to check a letter |
| Each witness | `keeper` | Say which fingerprints it holds and since when |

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
