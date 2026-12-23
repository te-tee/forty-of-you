# Forty of You

**See exactly what this AI would have answered if things had been different.**

A company's AI turns you down. You bring its decision letter here, and forty versions of you appear:
first with a different sex, age, origin or neighbourhood, then asking for something else. Each one
shows the answer the company's own AI gives, and your browser checks the proof. The company never
shows what is inside its AI.

Made for the [Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/). This is being
built one milestone at a time, and this page says only what already works.

## What works now

- Five separate sites, each with its own agents: the visitor's page, an invented lender and three witnesses.
- Each one passes the organisers' full check in Chrome, apart from the one request to a real AI model,
  which needs a key.

## Run it

You need Node 22 or newer.

```shell
npm install
npm run build
npm start        # then open http://localhost:4100
```

`npm run dev` starts the same five sites with live reload.

## Check it

```shell
npm run check         # types, tests and all five builds
npm run conformance   # the organisers' own check, in Chrome, on every site
npm run pages         # every page on phone and computer: no errors, no sideways scroll
```

The last two need Chrome 120 or newer. Set `CHROME` to its path if it isn't found.

## More

- [How it is put together](docs/architecture.md)
- [What the design can build on](docs/contract.md)

The lender, the witnesses and every person here are invented. Code: Apache 2.0. `vendor/agentic-web`
is the organisers' runtime and check, copied unchanged from
[cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web).
