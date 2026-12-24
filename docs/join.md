# How a company joins

A company with a small scoring model can let people check it here without showing what is inside. It takes four things.

1. **A public file.** Copy [`wrenfield.json`](../packages/protocol/src/companies/wrenfield.json) and describe your own form:
   each question, the other answers worth trying, and how a form becomes the 28 whole numbers your AI reads.
   [`company.ts`](../packages/protocol/src/company.ts) explains every part. If your AI reads fewer facts, fill up with
   `{ "nothing": true }`. Add the file to [`companies.ts`](../packages/protocol/src/companies.ts), and run
   `node scripts/examples.mjs`.
2. **An AI in whole numbers.** The proof fits one kind of model: 28 facts, 8 hidden units, one score.
   [`network.py`](../model/network.py) trains one, and `npm run secret` packs it with a random salt and a signing key.
3. **A server.** One line, as in [`apps/agency/api/ask.rs`](../apps/agency/api/ask.rs): your public file, and the name of
   the variable that holds your secret.
4. **A seal.** `npm run lodge` leaves the fingerprint of your AI, and the key you sign letters with, with the witnesses.
   Do it before you decide about anyone. A letter written earlier does not count.

What it costs you: about one second of computing on four cores for each person who asks, or two on one core.

What it gives away: answers, and answers do say something about a model. Someone with thousands of them could start to
copy it. This demo has no limit on questions. A real company should allow each letter a few, and it can, because every
question carries a letter that the company signed itself.

What it does not need: any change to how you decide, or anything about your other customers.
