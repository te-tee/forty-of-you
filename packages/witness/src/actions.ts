import { NO_INPUT, type SiteAction } from "@forty/agent-site/actions";
import { readSeals } from "@forty/protocol";
import { witness } from "./witness.ts";

export const listSeals: SiteAction = {
  name: "list_seals",
  description:
    "Read every sealed fingerprint this witness holds: the company, the fingerprint and when it was lodged. Call it for any question about what is held or since when.",
  effect: "read",
  // The same list goes back beside the words, so that a page can check it without trusting how anyone retells it.
  slyData: { writes: ["seals"] },
  inputSchema: NO_INPUT,
  execute: async () => {
    const seals = await readSeals();
    return {
      witness: witness.name,
      page: location.origin,
      seals,
      note: "A fingerprint shows whether an AI was swapped. It says nothing about whether the AI is good.",
      sly_data: { seals },
    };
  },
};
