import checkerUrl from "../checker.wasm?url";
import { loadChecker, type Claim } from "./check.ts";

const checker = fetch(checkerUrl).then(loadChecker);

self.onmessage = async ({ data: claim }: MessageEvent<Claim>) => {
  try {
    const check = await checker;
    const start = performance.now();
    const holds = check(claim);
    self.postMessage({ holds, ms: performance.now() - start });
  } catch {
    // Not "false": a checker that could not run has found nothing out.
    self.postMessage({ broken: true });
  }
};
