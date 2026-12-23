// Starts all five sites with live reload, each at its own origin.
import { spawn } from "node:child_process";
import { root, sites } from "./hosting.mjs";

const running = sites.map((site) =>
  spawn("npx", ["vite", "--clearScreen", "false"], { cwd: `${root}apps/${site}`, stdio: "inherit" }),
);
for (const child of running) {
  child.on("exit", () => {
    for (const other of running) other.kill();
  });
}
