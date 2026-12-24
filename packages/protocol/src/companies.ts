import type { Company } from "./company.ts";
import quillbrook from "./companies/quillbrook.json" with { type: "json" };
import wrenfield from "./companies/wrenfield.json" with { type: "json" };

/** The companies that have joined, each with its public file. */
export const COMPANIES = [quillbrook, wrenfield] as unknown as Company[];

export function companyWithId(id: string): Company {
  const company = COMPANIES.find((candidate) => candidate.id === id);
  if (!company) throw new Error(`No company "${id}" has joined.`);
  return company;
}

/** The company a letter names. */
export function companyCalled(name: string): Company {
  const company = COMPANIES.find((candidate) => candidate.name === name);
  if (!company) throw new Error(`${name} has not joined.`);
  return company;
}
