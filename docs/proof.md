# The AIs and the proof

## The lender's AI

Quillbrook is invented, but its AI learned from real decisions: 1,984 mortgage applications in Boston
in 1990, 241 of them turned down. The data is `loanapp` from the `wooldridge` package,
which has it from W. C. Hunter and M. B. Walker, *The Cultural Affinity Hypothesis and Mortgage Lending
Decisions* (1996). Money is counted 2.5 times, because a dollar bought that much more then.

It is a small network: 28 facts, 8 hidden units, one score. Zero or more is a yes. Quillbrook had two.

| | Quillbrook One | Quillbrook Two |
| --- | --- | --- |
| Reads | The whole form | Only the loan and the money |
| Agrees with the real decision | 90 in 100 | 89 in 100 |
| Black applicants it turned down | 80 | 67 |
| Of those, a yes with only their origin changed to white | **25** | **0** |

Nobody told the first one to look at origin. It copied what the lenders of 1990 did, and it was
hardly more accurate for it. The figures are in [`model/quillbrook.report.json`](../model/quillbrook.report.json),
written by [`model/quillbrook.py`](../model/quillbrook.py).

## The job agency's AI

In 2001 and 2002 Marianne Bertrand and Sendhil Mullainathan answered job adverts in Boston and Chicago with 4,870
invented applications. They gave each one a first name at random, and counted who was called back
(*Are Emily and Greg More Employable than Lakisha and Jamal?*, American Economic Review, 2004). The data is `resume`
from the `openintro` package. Wrenfield is invented too, and its AI learned from those callbacks.

| | Names like Emily and Greg | Names like Lakisha and Jamal |
| --- | --- | --- |
| Really called back, in the study | 9.7 in 100 | 6.4 in 100 |
| Wrenfield Ranker says yes | 42 in 100 | 18 in 100 |

The study gave names at random, so nothing else on an application explains the first row. The AI ranks applications and
says yes to the best 30 in 100. That is our choice, and it makes the gap wider than in the study. Of the 2,009
applications it turned down under a name like Lakisha or Jamal, **565 get a yes when only the name changes**.

It is a weak judge, as the callbacks were nearly a matter of luck: shown one application that was called back and one
that was not, it ranks them the right way round 64 times in 100, against 50 for a coin. Without the name it would be 63.
The figures are in [`model/wrenfield.report.json`](../model/wrenfield.report.json), written by
[`model/wrenfield.py`](../model/wrenfield.py).

Both AIs' weights are the companies' secrets and are not in this repository.

## The proof

The company seals its AI by lodging a fingerprint of the weights and a random salt. Then, for your
letter and eighty versions of it, it proves this one sentence:

> I know an AI with this fingerprint, and it gives exactly these 81 answers to exactly these 81 forms.

The proof shows nothing else about the AI. If one answer, one fact or the AI itself is different, it fails.

| | Measured on a 4-core Linux machine |
| --- | --- |
| One proof for all 81 answers | 5,248 bytes |
| Making it | 0.8 s, or 2.1 s on one core |
| Checking it in Chrome | 0.2 s |
| The checker | 840 KB, compressed |

- **Halo 2** on the Pasta curves, as Zcash uses it. It needs no trusted setup, so nobody holds a key that
  could forge a proof. The fingerprint is Poseidon.
- **Whole numbers only.** The AI decides and is proved with the same arithmetic. Nothing is rounded.
- **No downloaded key.** The checker works its key out from the circuit when it is built, and
  `npm run checker` makes the same file again, byte for byte.

The circuit is in [`proof/circuit`](../proof/circuit/src/circuit.rs), about 400 lines.

## The letter

The company signs the exact text of each letter (ECDSA P-256). The text holds the form as filled in, the
28 numbers its AI read, the answer and the fingerprint. The browser works out the 28 numbers again with
the [company's public file](../packages/protocol/src/companies/quillbrook.json), so a company cannot quietly read someone wrongly.

## The proof file

The answers can go to someone else. **Save the proof file** gives one JSON file of about 10 KB, and
[a page of its own](https://forty-of-you.vercel.app/#check) checks it, as does the package in
[`packages/proof-tool`](../packages/proof-tool).

| Field | What it holds |
| --- | --- |
| `letter` | The letter's exact text and the company's signature |
| `versions` | For each of the eighty versions, only what was different, such as `{ "name": "emily" }` |
| `answers` | 81 times a 1 for a yes or a 0 for a no, the letter's own first |
| `proof` | The one proof for all of them |

Nothing in it is taken on trust. The checker builds each form itself from the letter and what was different, works out its 28
numbers by the public recipe, and asks the three witnesses for the fingerprint. So the words on the page, such as "Emily
instead of Kenya", come from what was proved, and not from whoever made the file. A changed answer, version, letter or proof
fails ([the tests](../tests/proof-file.test.ts)).

The file holds the form of the person the letter is about. The company has that already. Anyone else would learn it.

## What it does not show

- That the AI is right, or good, or lawful. Only what it answers.
- That a person followed the AI's answer. The letter is the company's own word for that.
- Anything about large AIs such as chatbots. This works for small scoring models today.
- That the three witnesses are independent. One team runs them in this demo. A real one needs sites that owe the company nothing.
- Anything at all, if the company will not take part. That refusal is what the visitor then sees.
- The answers do leak a little: whoever asks often enough learns how the AI behaves. So each letter may ask 12 times a day.
  [How a company joins](join.md) says what that limit does and does not stop.

We wrote the circuit ourselves and nobody independent has reviewed it. Do not use it for real decisions yet.
