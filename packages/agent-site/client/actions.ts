/** What a site gives the organisers' runtime so an agent can use one of its functions. */
export interface SiteAction {
  name: string;
  description: string;
  effect: "read" | "write" | "irreversible";
  inputSchema: {
    type: "object";
    properties: Record<string, object>;
    required?: string[];
    additionalProperties: false;
  };
  availability?: "local-only" | "bridge";
  callerOrigins?: string[];
  execute(input: never): unknown;
}

export interface ActionRegistry {
  register(action: SiteAction): unknown;
}

/** The schema of an action that takes nothing. */
export const NO_INPUT: SiteAction["inputSchema"] = { type: "object", properties: {}, additionalProperties: false };

/**
 * Shares a read with every other agent site. Only for facts the public page already shows.
 */
export function shareWithEveryone(action: SiteAction): SiteAction {
  if (action.effect !== "read") throw new Error(`${action.name} is not a read, so it cannot be shared with everyone.`);
  return { ...action, availability: "bridge", callerOrigins: ["*"] };
}
