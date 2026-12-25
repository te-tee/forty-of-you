#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { checkProof } from "./index.ts";

const MARKS = { passed: "yes", failed: "NO", waiting: "not checked", running: "" };

const [path] = process.argv.slice(2);
if (!path || path.startsWith("-")) {
  console.log("Usage: forty-of-you-proof <proof file>\n\nChecks a proof file saved at https://forty-of-you.vercel.app. Ends with 0 when every answer holds.");
  process.exit(path ? 0 : 2);
}

const report = await checkProof(await readFile(path, "utf8"));
if (report.outcome === "unreadable") {
  console.error("This is not a proof file, or it is damaged, or about a company that has not joined.");
  process.exit(2);
}
if (report.outcome === "unreachable") {
  console.error("Too few of the sites that hold the fingerprints answered. This says nothing about the file.");
  process.exit(3);
}
for (const { state, label, detail } of report.steps) console.log(`${MARKS[state].padEnd(12)}${label}${detail ? `. ${detail}` : ""}`);
if (report.outcome === "fails") {
  console.log("\nThis file does not hold, so its answers are not shown.");
  process.exit(1);
}
const { letter, versions } = report;
console.log(`\n${letter.company} to ${letter.person}, ${letter.decidedAt.slice(0, 10)}: ${letter.answer}. The same AI also answered:\n`);
for (const { changes, answer } of versions) {
  console.log(`${answer.padEnd(5)}${changes.map(({ label, from, to }) => `${label}: ${to} instead of ${from}`).join(", ")}`);
}
