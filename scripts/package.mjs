// Builds the proof checker as a package that stands alone, in packages/proof-tool. It publishes nothing.
// To publish it: npm run package, and then `npm publish` in that folder, signed in to npm.
import { copyFileSync, cpSync, mkdirSync } from "node:fs";
import { build } from "vite";
import { root } from "./hosting.mjs";

const folder = `${root}packages/proof-tool/`;
await build({
  configFile: false,
  logLevel: "warn",
  build: {
    outDir: `${folder}dist`,
    target: "es2022",
    minify: false,
    lib: { entry: { index: `${folder}src/index.ts`, cli: `${folder}src/cli.ts` }, formats: ["es"] },
    rolldownOptions: { external: [/^node:/], output: { chunkFileNames: "core.js" } },
  },
});
copyFileSync(`${folder}index.d.ts`, `${folder}dist/index.d.ts`);
copyFileSync(`${root}packages/checker/checker.wasm`, `${folder}dist/checker.wasm`);
mkdirSync(`${folder}example`, { recursive: true });
copyFileSync(`${root}LICENSE`, `${folder}LICENSE`);
cpSync(`${root}apps/forty/public/example-proof.json`, `${folder}example/kenya.json`);
