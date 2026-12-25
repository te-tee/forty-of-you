import { desk, guide, keeper, messenger, twinMaker } from "./agents.ts";
import { keylessModel } from "./model.ts";

export { readWorry, type ReadWorry } from "./worry/index.ts";
export { keylessModel, type KeylessModel } from "./model.ts";

/** Every agent of all six sites. A partner's agents run in this page too, so each site has all. */
export const keylessAgents = () => keylessModel([guide, twinMaker, messenger, desk, keeper]);
