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

Made for the [Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/). This is being
built one milestone at a time, and this page says only what already works.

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
- You can say what worries you in your own words, such as "I think it was my surname". The agents put the versions
  that answer it first, and say what the company's form never asked. Words they cannot place lead on too, with every
  fact taking its turn.
- **No AI key is needed.** Without one, plain rules in the page play the agents on the same agent network. With your
  own key, a real model does.
- When a company will not take part, the page writes the letter that asks it, for the EU, the US or elsewhere.
- When the answer could change, or a person should look again, the page writes the letter back, with all forty answers
  and the fingerprint anyone can compare. You send it yourself.
- **Your own case.** Fill in either company's form yourself, or change a few of a sample's answers. The company's AI
  decides, and you get your own letter and your own forty.
  With an AI key, the agents can fill the form in from what you say.
- You can ask a company to cheat in three ways, or to refuse, and watch the check catch it.
- **A lender**, whose AI learned from 1,984 real mortgage decisions, and **a job agency**, whose AI learned from
  4,870 applications that researchers sent to real employers under different first names. Kenya is turned down. With each
  of the 18 white names of that study and nothing else changed, the answer is a yes.
- A company joins with one public file, one secret and one line of code, and each letter may ask it 12 times a day.
  [How a company joins](docs/join.md) says what it costs and what it gives away.
- Each AI answers for 81 versions of an application and proves every answer. The proof takes about 2.3 seconds to make
  on the live servers, about one on our test computer, and 0.2 seconds to check in Chrome.
  [The AIs and the proof](docs/proof.md) has the figures and the limits.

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
npm run conformance   # the organisers' own check, in Chrome, on every site
npm run journey       # every letter to its ending, and every cheat caught, on phone, computer and by keyboard
                      # also what people type in a hurry, such as "bad credit"
npm run pages         # every page on phone and computer: no errors, no sideways scroll
```

The last three need Chrome 120 or newer. Set `CHROME` to its path if it isn't found.

## More

- [How it is put together](docs/architecture.md)
- [The AIs and the proof](docs/proof.md)
- [How a company joins](docs/join.md)
- [What the design can build on](docs/contract.md)

The companies, the witnesses and every person here are invented. Code: Apache 2.0. `vendor/agentic-web`
is the organisers' runtime and check, copied unchanged from
[cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web).
