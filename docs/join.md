# How a company joins

You have a small scoring model that decides about people, and you want them to be able to check it without showing
anyone what is inside. This is what it takes, what it costs, and what it does not do.

## What a person gets

They bring the letter you signed. Their browser asks your server what the same AI would have answered for eighty
versions of them, and checks one proof for all of it. They see the answers. They never see a score, a weight or a rule.

## What you do

1. **Describe your form in one public file.** Copy
   [`wrenfield.json`](../packages/protocol/src/companies/wrenfield.json): your questions, the other answers worth trying,
   and how a form becomes the 28 whole numbers your AI reads. [`company.ts`](../packages/protocol/src/company.ts) explains
   every part. If your AI reads fewer facts, fill up with `{ "nothing": true }`. Leave out `invented`, which is for demo
   companies only. Add the file to [`companies.ts`](../packages/protocol/src/companies.ts) and run
   `node scripts/examples.mjs`, so that the tests cover your form too.
2. **Bring an AI the proof can read.** It fits one kind of model today: 28 facts, 8 hidden units, one score, all in
   whole numbers. [`network.py`](../model/network.py) trains one.
3. **Make your secret.** `npm run secret` packs the AI with a random salt and a key for signing letters. Add your AI's name
   to the list in [`secret.mjs`](../scripts/secret.mjs) first. Keep the line it writes like any other key.
4. **Run the server.** One line, as in [`apps/agency/api/ask.rs`](../apps/agency/api/ask.rs): your public file, and the
   name of the variable that holds your secret. It needs no database and keeps nothing about anyone.
5. **Seal your AI before it decides about anyone.** `npm run lodge` leaves its fingerprint, and the key you sign with, with
   the witnesses. A letter written before the seal does not pass.
6. **Sign your letters.** Your own system calls `Desk::decide` from [`proof/company`](../proof/company/src/lib.rs) and sends
   the signed letter with the decision. A real company's server decides for nobody who just writes to it.

When you change your AI, lodge the new fingerprint and keep the old AI in your secret for as long as its letters count.

## What it costs

About one second of computing on four cores for each question, or two on one core, with 7 KB sent each way.

## What it gives away

Every answer says a little about the model, so someone who could ask without end could learn to copy it.

- **Only letters you signed can ask**, so only people you decided about.
- **Each letter may ask a few times a day.** You set the number as `questionsADay` in your public file, and it is 12 here.
  One question is 80 answers.
- The count is in the memory of one server, in [`limit.rs`](../proof/company/src/limit.rs). If you run several servers, or
  your host starts and stops them, keep the count in a database of your own instead. We have not built that.
- Someone with many letters has many questions. This limit slows a copy down. It does not make one impossible.

The two companies here are made up and hand a letter to anyone who fills in a form, so in this demo the limit shows how it
works and protects nothing.

## What it does not do

- It does not say whether your AI is right, or good, or lawful.
- It does not change how you decide.
- Nobody independent has reviewed the proof yet. Do not use it for real decisions before that.
