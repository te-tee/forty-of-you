# Forty of You

**See exactly what this AI would have answered if things had been different.**

A company's AI turns you down. You bring its decision letter here, and forty versions of you appear:
first with a different sex, age, origin or neighbourhood, then asking for something else. Each one
shows the answer the company's own AI gives, and your browser checks the proof. The company never
shows what is inside its AI.

In 2025 the EU's highest court said that a clear explanation of an automated decision may tell a person how
far "a variation in the personal data taken into account would have led to a different result"
([case C-203/22](https://curia.europa.eu/jcms/upload/docs/application/pdf/2025-02/cp250022en.pdf)). This is one
way to do that without a company giving its AI away.

Made for the [Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/). This is being
built one milestone at a time, and this page says only what already works.

## What works now

- Five separate sites, each with its own agents: the visitor's page, an invented lender and three witnesses.
- Each one passes the organisers' full check in Chrome, apart from the one request to a real AI model,
  which needs a key.
- The journey from a signed decision letter to forty answers for who you are and forty for what you ask for, with
  five checks in your browser. It takes about 1.5 seconds on our test computer. Four letters show four different endings.
- You can say what worries you in your own words, such as "I think it was my surname". The agents put the versions
  that answer it first, and say what the lender's form never asked.
- **No AI key is needed.** Without one, plain rules in the page play the agents on the same agent network. With your
  own key, a real model does.
- When a company will not take part, the page writes the letter that asks it, for the EU, the US or elsewhere.
- When the answer could change, or a person should look again, the page writes the letter back, with all forty answers
  and the fingerprint anyone can compare. You send it yourself.
- You can ask the lender to cheat in three ways, or to refuse, and watch the check catch it.
- The lender's AI, trained on 1,984 real mortgage decisions, answers for 81 versions of an application and
  proves every answer. The proof takes about a second to make and 0.2 seconds to check in Chrome.
  [The AI and the proof](docs/proof.md) has the figures and the limits.

## Run it

You need Node 22 or newer, and [Rust](https://rustup.rs) for the lender's server.

```shell
npm install
npm run lender   # builds the lender's server, a few minutes the first time
npm run build
npm start        # then open http://localhost:4100
```

`npm run dev` starts the same five sites with live reload. On your computer the lender runs with a test
AI whose secret is public, so its fingerprint is not the live one.

## Check it

```shell
npm run check         # types, tests and all five builds
npm run proof:test    # the circuit and the lender's server, and every way we know to cheat
npm run conformance   # the organisers' own check, in Chrome, on every site
npm run journey       # every letter to its ending, and every cheat caught, on phone, computer and by keyboard
npm run pages         # every page on phone and computer: no errors, no sideways scroll
```

The last three need Chrome 120 or newer. Set `CHROME` to its path if it isn't found.

## More

- [How it is put together](docs/architecture.md)
- [The AI and the proof](docs/proof.md)
- [What the design can build on](docs/contract.md)

The lender, the witnesses and every person here are invented. Code: Apache 2.0. `vendor/agentic-web`
is the organisers' runtime and check, copied unchanged from
[cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web).
