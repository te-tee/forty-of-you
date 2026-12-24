// Writes packages/protocol/src/recipe.examples.json: random forms for each company, and the
// numbers this repository's browser code makes of them. The Rust server must make the same.
// Run it after changing a company's file: `node scripts/examples.mjs`.
import { writeFileSync } from "node:fs";
import { COMPANIES, encode } from "../packages/protocol/src/index.ts";

const EACH = 240;

/** The same forms every time, from a small well-known generator. */
function randomFrom(seed) {
  let state = seed;
  return () => {
    state = (state * 48_271) % 2_147_483_647;
    return state / 2_147_483_647;
  };
}

/** Mostly small numbers, some huge ones, and the limits themselves. */
function numberFrom(random, { min, max }) {
  const pick = random();
  if (pick < 0.04) return min;
  if (pick < 0.08) return max;
  const top = max - min > 1_000 ? min + (max - min) * random() ** 6 : max;
  return Math.round(min + (top - min) * random());
}

function formFrom(random, { fields }) {
  return Object.fromEntries(
    fields.map((field) => {
      if (field.kind === "number") return [field.id, numberFrom(random, field)];
      if (field.kind === "yes-no") return [field.id, random() < 0.5];
      return [field.id, field.options[Math.floor(random() * field.options.length)].id];
    }),
  );
}

const lines = COMPANIES.map((company, index) => {
  const random = randomFrom(4_040 + index);
  const examples = Array.from({ length: EACH }, () => {
    const form = formFrom(random, company);
    return JSON.stringify([form, encode(company, form)]);
  });
  return `${JSON.stringify(company.id)}: [\n${examples.join(",\n")}\n]`;
});
writeFileSync(new URL("../packages/protocol/src/recipe.examples.json", import.meta.url), `{\n${lines.join(",\n")}\n}\n`);
console.log(`Wrote ${EACH} forms for ${COMPANIES.map(({ name }) => name).join(" and ")}.`);
