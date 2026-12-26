/** Letters that people and AI models write in more than one way. */
const SAME: Record<string, string> = { "’": "'", "‘": "'", "“": '"', "”": '"', "„": '"', "«": '"', "»": '"', "–": "-", "—": "-", "\u00a0": " ", "\u202f": " " };

/** The text in plain small letters, with the place each of them had. */
function plainly(text: string): { plain: string; at: number[] } {
  let plain = "";
  const at: number[] = [];
  [...text].reduce((index, letter) => {
    const known = SAME[letter] ?? letter.toLowerCase();
    const small = /\s/.test(known) ? " " : known;
    if (small !== " " || !plain.endsWith(" ")) {
      plain += small;
      for (let part = 0; part < small.length; part += 1) at.push(index);
    }
    return index + letter.length;
  }, 0);
  return { plain, at };
}

/** Finds a quote in what someone wrote and gives back their own words, or null when they never wrote that. */
export function quoted(words: string, quote: string): string | null {
  const wanted = plainly(quote).plain.replace(/^[\s".…]+|[\s".…,;:]+$/g, "");
  if (wanted.length < 2) return null;
  const { plain, at } = plainly(words);
  const start = plain.indexOf(wanted);
  if (start < 0) return null;
  const end = at[start + wanted.length - 1]!;
  return words.slice(at[start]!, end + [...words.slice(end)][0]!.length);
}
