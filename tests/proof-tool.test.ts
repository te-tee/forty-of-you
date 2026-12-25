import { execFile } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { beforeAll, describe, expect, it } from "vitest";
import type * as Written from "../packages/proof-tool/index.d.ts";
import * as source from "../packages/proof-tool/src/index.ts";

// The types that the package comes with say what its code does. This line does not compile otherwise.
const written: typeof Written = source;

const run = promisify(execFile);
const held = ["library", "courier", "borrowers"].map((name) => ({
  name,
  seals: JSON.parse(readFileSync(`apps/${name}/public/seals.json`, "utf8")).seals,
}));

describe("the package", () => {
  let folder: string;
  beforeAll(async () => {
    await run("node", ["scripts/package.mjs"]);
    // Far from this repository, so that it can lean on nothing here.
    folder = mkdtempSync(path.join(tmpdir(), "proof-tool-"));
    for (const part of ["dist", "example", "package.json"]) cpSync(`packages/proof-tool/${part}`, path.join(folder, part), { recursive: true });
  }, 60_000);

  it("checks the example by itself, in plain Node", async () => {
    writeFileSync(path.join(folder, "held.json"), JSON.stringify(held));
    const script = `
      import { readFileSync } from "node:fs";
      import { checkProof } from "forty-of-you-proof";
      const file = readFileSync("example/kenya.json", "utf8");
      const report = await checkProof(file, { held: JSON.parse(readFileSync("held.json", "utf8")) });
      const odd = await checkProof(file.replace('"answers":"0', '"answers":"1'), { held: JSON.parse(readFileSync("held.json", "utf8")) });
      console.log(JSON.stringify([report.outcome, report.versions.length, odd.failed]));`;
    const { stdout } = await run("node", ["--input-type=module", "-e", script], { cwd: folder });
    expect(JSON.parse(stdout)).toEqual(["holds", 80, "proof"]);
  });

  it("says how to use its command, and turns away what is no proof file", async () => {
    const help = await run("node", ["dist/cli.js", "--help"], { cwd: folder });
    expect(help.stdout).toContain("Usage: forty-of-you-proof <proof file>");
    await expect(run("node", ["dist/cli.js", "held.json"], { cwd: folder })).rejects.toMatchObject({ code: 2 });
  });

  it("is what its types say", () => expect(Object.keys(written).sort()).toEqual(["WITNESSES", "checkProof", "loadChecker"]));
});
