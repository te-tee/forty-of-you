# The AI and the proof

## The AI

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
hardly more accurate for it. The figures are in [`model/report.json`](../model/report.json), written by
[`model/train.py`](../model/train.py). The weights are the lender's secret and are not in this repository.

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

The lender signs the exact text of each letter (ECDSA P-256). The text holds the form as filled in, the
28 numbers its AI read, the answer and the fingerprint. The browser works out the 28 numbers again with
the [public recipe](../packages/protocol/src/recipe.json), so a lender cannot quietly read someone wrongly.

## What it does not show

- That the AI is right, or good, or lawful. Only what it answers.
- That a person followed the AI's answer. The letter is the company's own word for that.
- Anything about large AIs such as chatbots. This works for small scoring models today.
- Anything at all, if the company will not take part. That refusal is what the visitor then sees.
- The answers do leak a little: whoever asks often enough learns how the AI behaves. A real company would
  limit how often one letter may ask.

We wrote the circuit ourselves and nobody independent has reviewed it. Do not use it for real decisions yet.
