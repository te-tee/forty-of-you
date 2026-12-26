import workerUrl from "./worker.ts?worker&url";
import type { Claim } from "./check.ts";

export type { Claim };

export interface Verdict {
  holds: boolean;
  /** How long the check itself took. */
  ms: number;
}

/** The part of Trusted Types this file uses. TypeScript does not know the browser's yet. */
interface TrustedTypes {
  createPolicy(name: string, rules: { createScriptURL(url: string): string }): { createScriptURL(url: string): string };
}

/** The security policy lets a page start a script only through a policy with a known name, and this one allows exactly one address. */
const makePolicy = () =>
  (window as { trustedTypes?: TrustedTypes }).trustedTypes?.createPolicy("forty-checker", { createScriptURL: () => workerUrl });
/** A page may make a policy of that name only once, so every checker in a visit shares it. */
let policy: ReturnType<typeof makePolicy>;

type Reply = Verdict | { broken: true };

/** Runs the checker beside the page, so the page never freezes. */
export class ProofChecker {
  readonly #worker: Worker;
  #last: Promise<unknown> = Promise.resolve();

  /** Starts loading the checker. Do this early: it is about 840 KB. */
  constructor() {
    policy ??= makePolicy();
    this.#worker = new Worker(policy?.createScriptURL("") ?? workerUrl, { type: "module" });
  }

  /** Whether the proof holds. Rejects when the checker itself could not run. */
  check(claim: Claim): Promise<Verdict> {
    const verdict = this.#last.then(() => this.#ask(claim));
    this.#last = verdict.catch(() => undefined);
    return verdict;
  }

  #ask(claim: Claim): Promise<Verdict> {
    return new Promise((resolve, reject) => {
      this.#worker.onmessage = ({ data }: MessageEvent<Reply>) =>
        "broken" in data ? reject(new Error("The checker could not run.")) : resolve(data);
      this.#worker.onerror = () => reject(new Error("The checker could not load."));
      this.#worker.postMessage(claim);
    });
  }
}
