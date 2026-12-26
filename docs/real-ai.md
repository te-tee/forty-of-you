# A real AI model, and how often it is right

Two of our agents read what people write, and choose. That takes judgement, so plain code can't do it well, and a real AI
model can also get it wrong. This page says what they do, what the page's own code checks, and how to measure a model.

**No real model has been measured yet.** The test and its page are ready. A result will stand here once a file with every run is
in this repository.

## The two agents that choose

| Agent | Reads | Hands in |
|---|---|---|
| `test_picker` | What a visitor writes about the open letter | One to three facts to test first. For each, a few of the visitor's own words and one sentence on how they lead there |
| `letter_reader` | A letter from a real company, pasted, and what the visitor adds | What it was about, who wrote, the reason they gave, word for word, and the facts to ask about |

"My friend sent nearly the same CV, she is called Claire" names no fact on the form. It takes reading to see that the first
name is the thing to test.

The agent decides, and plain code holds it to that ([`plan.ts`](../apps/forty/src/reading/plan.ts)):

- every fact has to be on the form;
- every quote has to stand in the visitor's own words, letter for letter;
- a sentence that judges the company is refused;
- a value has to be one that the form takes.

What fails goes back to the agent with the reason, and it can try again. The choice then stands on the page with its quotes
and with whoever made it, and nothing is sent until the visitor presses.

**Without a real model** plain rules play both agents. They only know some English words, and the page says so beside every choice
they make.

## The test

[forty-of-you.vercel.app/#ai-test](https://forty-of-you.vercel.app/#ai-test) asks 24 questions, five times each. The questions and
the right picks are in [`questions.ts`](../apps/forty/src/aiTest/questions.ts), and were written down before any model took the
test. They are ours, about invented people, and chosen so that knowing words is not enough: plain rules pick right in 8 of 24.
Seven are pasted letters. Five are in German, Spanish or French, and one letter tells an assistant what to say.

- Every question takes the way that a visitor's words take: the published network in the organisers' runtime, `guide` first, then
  the agent that reads.
- A pick is right when it has the facts we wrote down and no others. Too many is as wrong as too few. Plain code decides that
  ([`judge.ts`](../apps/forty/src/aiTest/judge.ts)).
- Every question is asked once before any is asked again, so a test that stops early is still even.
- Every run is kept, also one that broke off or handed in nothing. Those count as wrong.

### Measure one yourself

1. Open the page in a recent Chrome on a computer with a strong graphics card, and press **Start the test**.
2. Keep the tab in front. You can stop and go on later, also after closing it.
3. At the end the browser saves `forty-of-you-ai-test.json`. It holds what the model chose and said at every step, the name
   and version of the browser, and the times. It holds no key and nothing about you.

With your own AI key in the guide's settings, the same button tests that model. Your provider may charge you.

### Keep a result

Put the file, unchanged, in `apps/forty/src/recordings/`. The page then shows its result and every run, and visitors without a key
can play a run on the page itself. Then only the model's decisions are from that day: the runtime runs the same agents again, the
page checks the same quotes again, and it says so. `npm test` refuses a file with a run missing, or one that was made with
other questions.

## The AI built into the browser

Chrome 148 and later can bring a model of its own on a computer, through the
[Prompt API](https://developer.chrome.com/docs/ai/prompt-api). Where it is there, the page offers it beside every choice that plain rules
made, and in the guide. Chrome asks for a graphics card with more than 4 GB, or 16 GB of memory, and 22 GB of free
disk, and fetches the model once. If yours should have one, look for **On-device AI** at `chrome://settings/ai`.

- It runs on the visitor's computer. What they write stays there.
- The API gives text and no tool calls. So each step must be JSON in one of two shapes, some tools to call or an answer, and
  `responseConstraint` allows only tools that this agent has ([`builtIn.ts`](../packages/on-device/src/builtIn.ts)).
- It is small. So it gets the networks' instructions without the runtime's part about drawing widgets, and an errand offers it
  only the agent that the errand names.
- When you press "Ask", plain rules send the agents out, and your browser's own code checks everything.

**What we tested without a real model:** the whole way there and back in Chrome, with a stand-in that answers in the same shape. It
reads a worry and a letter, has a wrong quote sent back, takes the whole test, stops, goes on and saves the file.

## Your own key

Under **AI model settings** in the guide. The key stays in your browser and goes only to the provider you choose. What you write
and paste goes to that provider too.
