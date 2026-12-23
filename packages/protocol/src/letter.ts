import type { Form } from "./form.ts";
import type { Answer, Letter, SignedLetter } from "./types.ts";
import { factsOf } from "./words.ts";

interface Payload {
  version: number;
  id: string;
  company: string;
  person: string;
  decidedAt: string;
  ai: string;
  fingerprint: string;
  form: Form;
  row: number[];
  answer: Answer;
}

/** Reads what a letter says. It does not check the signature: `signedBy` does. */
export function readLetter(signed: SignedLetter): Letter {
  const { version, ...said } = JSON.parse(signed.payload) as Payload;
  if (version !== 1) throw new Error("This letter is of a kind this page cannot read.");
  return { ...said, facts: factsOf(said.form), signed };
}

/** Whether the holder of `key` (a P-256 public key, base64url) signed exactly this letter. */
export async function signedBy(key: string, { payload, signature }: SignedLetter): Promise<boolean> {
  const curve = { name: "ECDSA", namedCurve: "P-256" };
  try {
    const publicKey = await crypto.subtle.importKey("raw", fromBase64Url(key), curve, false, ["verify"]);
    const text = new TextEncoder().encode(payload);
    return await crypto.subtle.verify({ ...curve, hash: "SHA-256" }, publicKey, fromBase64Url(signature), text);
  } catch {
    return false;
  }
}

export function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const plain = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
  return Uint8Array.from(plain, (character) => character.charCodeAt(0));
}
