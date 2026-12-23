// Turns the two trained AIs into the lender's one secret line, for the QUILLBROOK_SECRET variable.
//
//   npm run lender:secret -- <folder with whole-form.json and money-only.json> <file to write>
//
// It makes a new signing key and new salts every time, so the fingerprints change too: lodge
// them with the witnesses again afterwards.
import { randomBytes, webcrypto } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const [folder, target] = process.argv.slice(2);
if (!folder || !target) throw new Error("Say which folder holds the AIs and which file to write.");
if (existsSync(target)) throw new Error(`${target} is already there. A new secret would orphan every letter it signed.`);

const { privateKey } = await webcrypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign"]);
const { d: signingKey } = await webcrypto.subtle.exportKey("jwk", privateKey);
const ai = (id, name) => ({
  id,
  name,
  salt: randomBytes(64).toString("base64url"),
  model: JSON.parse(readFileSync(path.join(folder, `${id}.json`), "utf8")),
});
const secret = { signingKey, ais: [ai("whole-form", "Quillbrook One"), ai("money-only", "Quillbrook Two")] };
writeFileSync(target, `${Buffer.from(JSON.stringify(secret)).toString("base64url")}\n`, { mode: 0o600 });
console.log(`Wrote ${target}. Keep it out of the repository.`);
