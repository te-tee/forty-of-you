/** What one proof is about: 81 rows, the first being the letter's own. */
export interface Claim {
  /** The sealed fingerprint of the AI, 32 bytes in hex. */
  fingerprint: string;
  /** Each version as the AI read it: 28 whole numbers from 0 to 256. */
  rows: number[][];
  /** The answer for each row. */
  answers: boolean[];
  proof: Uint8Array;
}

interface Exports {
  memory: WebAssembly.Memory;
  reserve(length: number): number;
  check(message: number, length: number): number;
}

/** Loads the checker, and gives back a function that is true only when a proof holds. */
export async function loadChecker(module: BufferSource | Response): Promise<(claim: Claim) => boolean> {
  const { instance } =
    module instanceof Response
      ? await WebAssembly.instantiateStreaming(module, {})
      : await WebAssembly.instantiate(module, {});
  const { memory, reserve, check } = instance.exports as unknown as Exports;
  return (claim) => {
    const message = messageFor(claim);
    if (!message) return false;
    const at = reserve(message.length);
    new Uint8Array(memory.buffer).set(message, at);
    return check(at, message.length) === 1;
  };
}

/** The bytes the checker reads: fingerprint, then answer and facts of each row, then the proof. */
function messageFor({ fingerprint, rows, answers, proof }: Claim): Uint8Array | null {
  if (!/^[0-9a-f]{64}$/.test(fingerprint) || rows.length !== answers.length) return null;
  const head = Uint8Array.from({ length: 32 }, (_, index) => parseInt(fingerprint.slice(2 * index, 2 * index + 2), 16));
  const table: number[] = [];
  for (const [index, row] of rows.entries()) {
    // Anything else would be cut to fit its bytes, and the check would be about other numbers.
    if (!row.every((fact) => Number.isInteger(fact) && fact >= 0 && fact <= 256)) return null;
    table.push(answers[index] ? 1 : 0, ...row.flatMap((fact) => [fact & 255, fact >> 8]));
  }
  const message = new Uint8Array(head.length + table.length + proof.length);
  message.set(head);
  message.set(table, head.length);
  message.set(proof, head.length + table.length);
  return message;
}
