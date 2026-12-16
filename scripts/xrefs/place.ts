// scripts/xrefs/place.ts — where a phrase of CrossReferences.org stands in a verse's English as public/data holds it (mw-fnvjof.17.427): the runs e[].t
// joined by a space, curly and straight marks the same, whole words only.

/** A place: the run the phrase starts in, where in that run it starts, and its length in the verse's English (it may run on over later runs). */
export type At = [run: number, offset: number, length: number];

/** The verse's English as public/data's runs make it, and where each run starts in it. */
export function verseEnglish(runs: readonly { t: string }[]): { text: string; starts: number[] } {
  const starts: number[] = [];
  let at = 0;
  for (const run of runs) {
    starts.push(at);
    at += run.t.length + 1;
  }
  return { text: runs.map((r) => r.t).join(' '), starts };
}

/** Curly and straight marks counted the same, one character for one. */
export const foldMarks = (s: string): string => s.replace(/[‘’‛′]/g, "'").replace(/[“”„″]/g, '"');

const DASH = /[—–]/;
const SPACE = /\s/;

/**
 * The text as it is matched: marks folded, and the spaces beside a dash left out (public/data draws a dash at a run's edge, so the runs joined by a space
 * read 'morning — the' where the source has 'morning—the'). `at[i]` is the place in `text` of the folded text's i-th character.
 */
export function foldForMatch(text: string): { folded: string; at: number[] } {
  const marks = foldMarks(text);
  let folded = '';
  const at: number[] = [];
  for (let i = 0; i < marks.length; i++) {
    if (SPACE.test(marks[i])) {
      let j = i;
      while (j < marks.length && SPACE.test(marks[j])) j++;
      const nextToDash = (i > 0 && DASH.test(marks[i - 1])) || (j < marks.length && DASH.test(marks[j]));
      if (nextToDash) {
        i = j - 1;
        continue;
      }
    }
    folded += marks[i];
    at.push(i);
  }
  return { folded, at };
}

const WORD = /[\p{L}\p{N}]/u;

/**
 * Every place `phrase` stands in `text` as whole words (a phrase that begins or ends with a letter or digit does not begin or end inside a word), in order,
 * as the start and length in `text`: what `text.slice` cuts out is the verse's own words.
 */
export function placesOf(text: string, phrase: string): Array<{ start: number; length: number }> {
  const hay = foldForMatch(text);
  const needle = foldForMatch(phrase.trim()).folded;
  if (needle === '') return [];
  const out: Array<{ start: number; length: number }> = [];
  const h = hay.folded;
  for (let i = h.indexOf(needle); i >= 0; i = h.indexOf(needle, i + 1)) {
    const end = i + needle.length;
    const before = i > 0 && WORD.test(needle[0]) && WORD.test(h[i - 1]);
    const after = end < h.length && WORD.test(needle[needle.length - 1]) && WORD.test(h[end]);
    if (before || after) continue;
    const start = hay.at[i];
    out.push({ start, length: hay.at[end - 1] + 1 - start });
  }
  return out;
}

/** The place in the runs of a start in the joined English. */
export function atOf(starts: readonly number[], start: number, length: number): At {
  let run = 0;
  while (run + 1 < starts.length && starts[run + 1] <= start) run++;
  return [run, start - starts[run], length];
}

/** The verse's English a place cuts out: what the letter stands before and the list prints. */
export function cut(runs: readonly { t: string }[], at: At): string {
  const { text, starts } = verseEnglish(runs);
  const start = starts[at[0]] + at[1];
  return text.slice(start, start + at[2]);
}
