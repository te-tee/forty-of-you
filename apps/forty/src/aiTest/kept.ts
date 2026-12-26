import { fingerprintOf, type TestFile } from "./run.ts";

/** The tests of real models that were kept, each as the browser saved it. See docs/real-ai.md. */
const FILES = import.meta.glob<TestFile>("../recordings/*.json", { import: "default" });
export const SOME_ARE_KEPT = Object.keys(FILES).length > 0;

/** The newest one first. */
export async function keptTests(): Promise<TestFile[]> {
  const files = await Promise.all(Object.values(FILES).map((load) => load()));
  return files.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

/** Where this browser keeps a test that is not at its end, so that a closed tab loses nothing. */
const PLACE = "forty-of-you-ai-test";

export async function unfinished(): Promise<TestFile | null> {
  try {
    const file = JSON.parse(localStorage.getItem(PLACE) ?? "null") as TestFile | null;
    // Questions that have changed since make a new test.
    return file?.questions === (await fingerprintOf()) ? file : null;
  } catch {
    return null;
  }
}

export function keepHere(file: TestFile | null): void {
  try {
    if (file) localStorage.setItem(PLACE, JSON.stringify(file));
    else localStorage.removeItem(PLACE);
  } catch {
    // A browser that keeps nothing still has the test on the page, and in the file it saves.
  }
}

/** Gives the visitor the whole test as one file. It holds what the model chose and said, and no key. */
export function saveFile(file: TestFile): void {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(file, null, 1)], { type: "application/json" }));
  link.download = "forty-of-you-ai-test.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1_000);
}
