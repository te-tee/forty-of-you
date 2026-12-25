# An agent network without an AI key

Most people who open an agentic site have no AI key, so they meet a settings form instead of an agent. This is how the six
sites here let them in without paying for a model: plain rules answer in the model's place. The organisers' runtime still
does the rest with your published network: the same agents, tools, limits, consent cards and partner sites. When a visitor
enters a key, a real model takes over.

You need one file, [`packages/keyless/src/model.ts`](../packages/keyless/src/model.ts). It is about 110 lines, imports
nothing and is Apache 2.0, like the rest.

## 1. Write a rule for each agent

A rule sees what the agent was asked and what its tools have returned so far. It answers with the next tool to call, or with
something to say.

```ts
import { keylessModel, resultOf, type Rules } from "./model.ts";

const shop: Rules = {
  // The agent that has a tool with this in its name.
  has: "website_read_opening_hours",
  next(turn) {
    if (!/open|close|hour/i.test(turn.request)) return { say: "Without an AI key I only know our opening hours." };
    const hours = resultOf(turn, "read_opening_hours");
    if (!hours) return { call: "read_opening_hours" };
    return { say: `We are open ${hours.value?.today} today.` };
  },
};

export const model = keylessModel([shop]);
```

An agent that calls other agents works the same way: they are tools too, and their answer is in `text`. Ours are in
[`agents.ts`](../packages/keyless/src/agents.ts).

## 2. Hand it to the runtime

After `boot` from the organisers' `runtime/index.js`, put the model in while there is no key. Do it for every network the
runtime loads, so that partner sites answer too:

```ts
const { engine } = await boot(root, options);
const hasKey = () => Boolean(engine.byokKey && engine.byokKey !== "demo");
if (!hasKey()) {
  const compile = engine._compile.bind(engine);
  engine._compile = async (...input) => {
    const compiled = await compile(...input);
    return hasKey() ? compiled : { ...compiled, llm: model };
  };
  engine.top.llm = model;
  engine.mockLLM = true;
}
```

`_compile`, `top` and `mockLLM` are the runtime's own insides, so read them again when you update the runtime. Ours is the
copy in [`vendor/agentic-web`](../vendor/agentic-web), and [`mount.ts`](../packages/agent-site/client/mount.ts) is where we
do this. The organisers' check passes with it.

## What to expect

- It understands the words you wrote rules for and nothing else. Let it say so, and say that a key gives real conversation.
- A partner whose agents you have no rule for answers "This assistant needs an AI key."
- Nothing leaves the page, so it costs nothing and has no limit.
