import { NO_INPUT, type SiteAction } from "@forty/agent-site/actions";
import { readSeals } from "@forty/protocol";
import { witness } from "./witness.ts";

export const listSeals: SiteAction = {
  name: "list_seals",
  description:
    "Read every sealed fingerprint this witness holds: the company, the fingerprint and when it was lodged. Call it for any question about what is held or since when.",
  effect: "read",
  inputSchema: NO_INPUT,
  execute: async () => ({
    witness: witness.name,
    page: location.origin,
    seals: await readSeals(),
    note: "A fingerprint shows whether an AI was swapped. It says nothing about whether the AI is good.",
  }),
};
