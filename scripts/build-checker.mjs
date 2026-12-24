// Builds the proof checker for the browser: packages/checker/checker.wasm.
//
// The checker first works out its key from the circuit, which takes several seconds in a
// browser. That result is always the same, so this script does it once, here, and writes the
// module out again with its memory already in that state. Nothing else changes: the code is
// byte for byte what the compiler made.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const PAGE = 65536;
const MEMORY = 5;
const DATA = 11;
const DATA_COUNT = 12;

/** A number as WebAssembly writes it: seven bits a byte, lowest first. */
function unsigned(value) {
  const bytes = [];
  do {
    const byte = value & 0x7f;
    value >>>= 7;
    bytes.push(value ? byte | 0x80 : byte);
  } while (value);
  return Buffer.from(bytes);
}

function signed(value) {
  const bytes = [];
  for (;;) {
    const byte = value & 0x7f;
    value >>= 7;
    if ((value === 0 && !(byte & 0x40)) || (value === -1 && byte & 0x40)) return Buffer.from([...bytes, byte]);
    bytes.push(byte | 0x80);
  }
}

function readUnsigned(bytes, at) {
  let value = 0;
  for (let shift = 0; ; shift += 7) {
    const byte = bytes[at++];
    value |= (byte & 0x7f) << shift;
    if (!(byte & 0x80)) return [value >>> 0, at];
  }
}

function sections(module) {
  const found = [];
  for (let at = 8; at < module.length; ) {
    const id = module[at];
    const [size, start] = readUnsigned(module, at + 1);
    found.push({ id, body: module.subarray(start, start + size) });
    at = start + size;
  }
  return found;
}

/** The parts of memory that are not zero, joined where the gap is too small to be worth a cut. */
function usedParts(memory) {
  const parts = [];
  for (let at = 0; at < memory.length; at += 64) {
    if (memory.subarray(at, at + 64).every((byte) => byte === 0)) continue;
    const last = parts.at(-1);
    if (last && at - last.end <= 64) last.end = at + 64;
    else parts.push({ start: at, end: at + 64 });
  }
  return parts;
}

/** Runs `prepare()` and returns the same module with the memory it left behind. */
async function prepared(module) {
  const { instance } = await WebAssembly.instantiate(module, {});
  instance.exports.prepare();
  const memory = Buffer.from(instance.exports.memory.buffer);
  const parts = usedParts(memory);

  const output = [module.subarray(0, 8)];
  for (const { id, body } of sections(module)) {
    let next = body;
    if (id === MEMORY) next = Buffer.concat([unsigned(1), Buffer.from([0]), unsigned(memory.length / PAGE)]);
    if (id === DATA_COUNT) next = unsigned(parts.length);
    if (id === DATA) {
      next = Buffer.concat([
        unsigned(parts.length),
        ...parts.flatMap(({ start, end }) => [
          Buffer.concat([Buffer.from([0, 0x41]), signed(start), Buffer.from([0x0b]), unsigned(end - start)]),
          memory.subarray(start, end),
        ]),
      ]);
    }
    output.push(Buffer.from([id]), unsigned(next.length), next);
  }
  return Buffer.concat(output);
}

// Leave the paths of this computer out, so that everyone who builds it gets the same bytes.
const cargoHome = process.env.CARGO_HOME ?? `${homedir()}/.cargo`;
const samePaths = [`--remap-path-prefix=${cargoHome}=/cargo`, `--remap-path-prefix=${root}=/`];
const target = "wasm32-unknown-unknown";
execFileSync(
  "cargo",
  [
    ...["build", "--release", "--locked", "-p", "forty-checker", "--target", target],
    ...["--config", `target.${target}.rustflags = ${JSON.stringify(samePaths)}`],
  ],
  { cwd: root, stdio: "inherit" },
);
const built = readFileSync(`${root}target/${target}/release/forty_checker.wasm`);
const module = await prepared(built);
writeFileSync(`${root}packages/checker/checker.wasm`, module);
console.log(`packages/checker/checker.wasm: ${module.length} bytes`);
console.log(`sha256 ${createHash("sha256").update(module).digest("hex")}`);
