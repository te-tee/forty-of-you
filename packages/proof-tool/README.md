# forty-of-you-proof

An AI turned someone down. They asked that same AI about eighty versions of themselves, and got the answers with one
proof. This checks the proof: that the sealed AI gave exactly these answers, about exactly this form.

It never learns how the AI works, it does not ask the company anything, and the file stays on your computer. No
dependencies, no account, no key.

```shell
npx forty-of-you-proof example/kenya.json
```

```js
import { checkProof } from "forty-of-you-proof";

const report = await checkProof(await file.text());

if (report.outcome === "holds") {
  const changed = report.versions.filter(({ answer }) => answer !== report.letter.answer);
  console.log(`${changed.length} of the 80 versions got another answer.`);
  console.log(changed[0].changes); // [{ label: "First name", from: "Kenya", to: "Emily", … }]
}
```

It works the same in Node 20 and later and in a browser.

## What it checks

1. The company signed the letter.
2. At least two other sites hold the fingerprint of the AI that wrote it, from before the letter.
3. The numbers that AI read are the form on the letter, by a public recipe.
4. One Halo 2 proof covers all 81 answers. No trusted setup.
5. The first of them is the answer in the letter.

`outcome` is `holds`, `fails` (with `failed`, the check that stopped it), `unreadable`, or `unreachable` when too few of the
other sites answered. Only `holds` comes with answers.

## Use it for your own

- **Your own witnesses.** Any two sites that serve a `/seals.json` will do: `checkProof(file, { witnesses: [{ name, origin }] })`.
  With `held` you pass the lists yourself, and nothing is fetched.
- **Only the proof.** `loadChecker(bytes)` gives you `(claim) => boolean`, where a claim is a fingerprint, 81 rows of 28 whole
  numbers, 81 answers and the proof.

## Limits

- It fits one kind of AI: a small scoring model with 28 facts, 8 hidden units and one score.
- It knows the forms of the two companies in the demo, Quillbrook Home Loans and Wrenfield Staffing. Both are invented.
- One team runs the three witnesses of the demo.
- It shows what an AI answered. It does not judge whether that is right.

Get a file of your own at [forty-of-you.vercel.app](https://forty-of-you.vercel.app), where you can also
[check one in the browser](https://forty-of-you.vercel.app/#check). The source is in
[te-tee/forty-of-you](https://github.com/te-tee/forty-of-you). Apache 2.0.
