import type { Form } from "@forty/protocol";

export interface ReadWorry {
  /** Facts about who they are, by id. */
  facts: string[];
  /** What they would have asked for, or sent, instead. */
  wish: Form;
  /** Things they named that are not on the form, though something close to them may be. */
  notOnTheForm: string[];
  /** Things they named that the company's AI does read, and that this page leaves as they are. */
  leftAsItIs: string[];
  /** The words that gave each of these away, by its id or name. */
  because: Record<string, string>;
}

/** Words, and what they point to. */
export type Words = [pattern: RegExp, ids: string[]][];

/** Plain letters, so that the patterns need to know only one apostrophe. */
export const plain = (text: string) => text.toLowerCase().replaceAll("’", "'");

/** What the words point to, and notes in `because` which words did. */
export function pointedTo(words: string, patterns: Words, because: Record<string, string>): string[] {
  const found: string[] = [];
  for (const [pattern, ids] of patterns) {
    const [match] = pattern.exec(words) ?? [];
    if (!match) continue;
    for (const id of ids) {
      because[id] ??= match;
      if (!found.includes(id)) found.push(id);
    }
  }
  return found;
}

/** Notes the words behind each wish: the part of the sentence that the pattern for it finds. */
export function noteWishes(words: string, wish: Form, patterns: Record<string, RegExp>, because: Record<string, string>) {
  for (const question of Object.keys(wish)) because[question] = patterns[question]?.exec(words)?.[0].trim() ?? words.slice(0, 60);
}

/** The names of a sex, an origin or a family, which people use for more than one fact. */
export const SEX = /\b(woman|women|female|girl|man|men|male|gender|sex|sexis[mt]|mother|father|lady)\b/;
export const ORIGIN = /\bwhere (i'?m|i am|i come|my (family|parents) (is|are|comes?)) from\b|\b(black|white|hispanic|latin[aox]?|race|racis[mt]|racial|ethnic\w*|origins?|skin|immigrants?|foreign\w*|nationality)\b/;
export const AGE = /\b(ages?|ageis[mt]|old|older|young|younger|too old|elderly|retire\w*|pension\w*|(over|under|past) (30|35|40|45|50|55|60|65|70)|[2-7]\d years old)\b|\b(i'?m|i am|i was|i were|being|turned) [2-7]\d\b(?![,.]?\d|\s?k\b)/;
export const KIDS = /\b(kids?|child(ren)?|bab(y|ies)|pregnan\w*|dependants?|dependents?|(big|large) family)\b/;
export const MARRIED = /\b(un)?married\b|\b(marriage|divorced?|widow(ed|er)?|wife|husband|not married|i'?m single|i am single|being single)\b/;

/** What neither company asks. */
export const NOBODY_ASKS: Words = [
  [/\baccent\b/, ["an accent"]],
  [/\b(disab\w*|wheelchair|illness|health|sick)\b/, ["a health condition"]],
  [/\b(gay|lesbian|trans|transgender|queer|lgbt\w*)\b/, ["who someone loves or their gender identity"]],
  [/\b(religio\w*|muslim|jewish|christian|hindu|church|mosque|headscarf|hijab|kippah|turban)\b/, ["religion"]],
  [/\b(visa|citizen\w*|passport|residence permit)\b/, ["citizenship"]],
];
