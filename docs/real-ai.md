# A real AI model, without a key

Plain rules play the agents for a visitor without an AI key ([how](keyless.md)). Two more ways are in
[`packages/on-device`](../packages/on-device). Both give the organisers' runtime a model that answers `chat`, so the published
networks, the tools, the limits and the partner sites stay the same.

## The AI built into the browser

Chrome 148 and later can bring a model of its own on a computer, through the
[Prompt API](https://developer.chrome.com/docs/ai/prompt-api). Where it is there, the guide shows **Let a real AI answer**.
Chrome asks for a graphics card with more than 4 GB, or 16 GB of memory, and 22 GB of free disk, and fetches the model once.
On a phone, and in other browsers, the button does not show.

- It runs on the visitor's computer. What they say to it stays there.
- The API gives text and no tool calls. So each step must be JSON in one of two shapes, some tools to call or an answer, and
  `responseConstraint` allows only tools that this agent has ([`builtIn.ts`](../packages/on-device/src/builtIn.ts)).
- It is a small model, and it can be wrong. It plays the agents in the chat only. When you press "Ask", plain rules send the
  agents out, and your browser's own code checks everything.

**What we tested:** the way there and back, in Chrome, with a stand-in that gives fixed answers in the same shape. We say here
when a run with the real model has been kept.

## A recording of a true run

After a real model has answered in the guide, with a key or built in, **Save what the AI chose and said** gives you a file. It
holds your questions, and what the model chose and said at every step. It holds no key.

Put one in `apps/forty/src/recordings/`, and the guide shows **Watch a real AI do it** to everyone without a key. Then only the
model's part is recorded. The runtime runs the same agents again, the other sites are asked again, and the page changes
again. The page names the model and the day. There is none in this repository yet.

## Your own key

Under **AI model settings** in the guide. The key stays in your browser and goes only to the provider you choose.
