// Turns a company's trained AIs into its one secret line, for its environment variable.
//
//   npm run secret -- <company> <folder with the AIs> <file to write>
//
// It makes a new signing key and new salts every time, so the fingerprints change too: lodge
// them with the witnesses again afterwards.
import { randomBytes, webcrypto } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/** Each company's AIs, by file and by name. The one it uses now comes last. */
const AIS = {
  quillbrook: { "whole-form": "Quillbrook One", "money-only": "Quillbrook Two" },
  wrenfield: { "whole-form": "Wrenfield Ranker" },
};

const [company, folder, target] = process.argv.slice(2);
if (!AIS[company] || !folder || !target) {
  throw new Error(`Name a company (${Object.keys(AIS).join(" or ")}), the folder with its AIs, and the file to write.`);
}
if (existsSync(target)) throw new Error(`${target} is already there. A new secret would orphan every letter it signed.`);

const { privateKey } = await webcrypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign"]);
const { d: signingKey } = await webcrypto.subtle.exportKey("jwk", privateKey);
const ais = Object.entries(AIS[company]).map(([id, name]) => ({
  id,
  name,
  salt: randomBytes(64).toString("base64url"),
  model: JSON.parse(readFileSync(path.join(folder, `${id}.json`), "utf8")),
}));
writeFileSync(target, `${Buffer.from(JSON.stringify({ signingKey, ais })).toString("base64url")}\n`, { mode: 0o600 });
console.log(`Wrote ${target}. Keep it out of the repository, unless it is a test secret.`);
