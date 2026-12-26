import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { describe, expect, it } from "vitest";
import { keylessModel, resultOf } from "../packages/keyless/src/model.ts";

/** The example in docs/keyless.md, run as it is written there. */
const example = /```ts\nimport .*?\n(.*?)```/s.exec(readFileSync("docs/keyless.md", "utf8"))![1]!;
const code = stripTypeScriptTypes(example).replace("export const model =", "return");
const model = new Function("keylessModel", "resultOf", code)(keylessModel, resultOf) as ReturnType<typeof keylessModel>;

const tools = [{ function: { name: "website_read_opening_hours" } }];
const user = (content: string) => ({ role: "user" as const, content });

describe("the example in docs/keyless.md", () => {
  it("calls its tool, then answers with what came back", async () => {
    const messages = [user("When do you open?")];
    expect(await model.chat({ messages, tools })).toMatchObject({
      toolCalls: [{ function: { name: "website_read_opening_hours" } }],
    });
    const result = { status: "succeeded", result: { today: "9 to 5" } };
    const back = { role: "tool" as const, name: "website_read_opening_hours", content: JSON.stringify(result) };
    expect(await model.chat({ messages: [...messages, back], tools })).toMatchObject({ content: "We are open 9 to 5 today." });
  });

  it("says what it cannot do", async () => {
    expect(await model.chat({ messages: [user("Do you sell shoes?")], tools })).toMatchObject({
      content: "Without an AI key I only know our opening hours.",
    });
  });
});
