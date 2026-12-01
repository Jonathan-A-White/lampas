// tests/support/lxx-align-choose.ts — what the per-book model-pass tests share (story mw-u2w5klk.349.99): tests/unit/lxx-align-choose.test.ts holds the book-agnostic tests and tests/unit/lxx-align-choose-<code>.test.ts
// each book's own, so a pass on one book edits no file of another's. A helper two of them need is here, not copied.
import type { EnglishChunk, GreekWord, Verse } from '../../src/data/chapter';
import { isPronounWord, lettersOf, SUPPLIED_FOR_VERB } from '../../scripts/lxx/align';

export const joined = (verse: Verse): string => verse.e.map((c) => c.t).join(' ');
// an aligned chunk with no Greek word is an English pronoun settlePronouns let go of (mw-u2w5klk.349.207): it has no positions to be compared by
export const aligned = (v: Verse): EnglishChunk[] => v.e.filter((c) => c.y === 'align' && c.g.length > 0);
/**
 * Whether the chunk is one English pronoun on one Greek word: the pairs settlePronouns may let go of or give another Greek word (mw-u2w5klk.349.207), and the fix rows may take the Greek word of, so a verse the
 * model pass cut is held to them by the pronoun tests (tests/unit/lxx-align-pronouns.test.ts, the per-book ones), not by this comparison.
 */
const pronounPair = (c: EnglishChunk): boolean => {
  const words = c.t.split(/\s+/).filter(Boolean);
  return words.length === 1 && c.g.length === 1 && isPronounWord(lettersOf(words[0]));
};
/**
 * How the aligner's own chunks of `now` (the model pass applied) differ from those of `was` (without it), by Greek positions: none, in a verse the model pass left alone. A chunk keeps its
 * positions and confidence; its text may be short of the words Brenton supplies for a verb that the model paired with a Greek word of their own (joinSupplied joins only a chunk with no Greek:
 * "they moved" is "moved" when the model gives "they" a word), and of nothing else.
 */
export const alignedDiffs = (was: Verse, now: Verse): string[] => {
  const out: string[] = [];
  const key = (c: EnglishChunk): string => c.g.join(',');
  // a lead chunk (mw-u2w5klk.274.14) is supplied words paired to the verb's Greek word without joining it, so another chunk holds the same word: it is left out on both sides
  const isLead = (v: Verse, d: EnglishChunk): boolean =>
    d.c === 0.5 && d.t.split(/\s+/).every((w) => SUPPLIED_FOR_VERB.has(lettersOf(w))) && v.e.some((o) => o !== d && o.g.some((k) => d.g.includes(k)));
  const after = new Map(aligned(now).filter((c) => !isLead(now, c) && !pronounPair(c)).map((c) => [key(c), c]));
  for (const c of aligned(was).filter((c) => !isLead(was, c) && !pronounPair(c))) {
    const d = after.get(key(c));
    if (!d) {
      out.push(`${c.t}|${key(c)}: no longer an aligned chunk`);
      continue;
    }
    after.delete(key(c));
    if (d.c !== c.c) out.push(`${c.t}|${key(c)}: confidence ${c.c} became ${d.c}`);
    const cut = c.t.split(/\s+/).filter(Boolean);
    const rest = d.t.split(/\s+/).filter(Boolean);
    const lead = cut.slice(0, cut.length - rest.length);
    const supplied = lead.every((w) => SUPPLIED_FOR_VERB.has(lettersOf(w)));
    if (c.t !== d.t && !(lead.length > 0 && cut.slice(lead.length).join(' ') === d.t && supplied)) out.push(`${c.t}|${key(c)}: text became ${d.t}`);
  }
  for (const d of after.values()) out.push(`${d.t}|${key(d)}: a new aligned chunk`);
  return out;
};


/**
 * What case and number the Greek pronoun (αὐτός) of an English pronoun's chunk may have (mw-u2w5klk.349.207), written out here and not read from scripts/lxx/align.ts pronounFits, so a test of it is not its own proof:
 * a subject is nominative, a possessive genitive, an object any other case, by number. A Greek pronoun is P-<case><number><gender>.
 */
export const AUTOS_CODE: Readonly<Record<string, RegExp>> = {
  he: /^P-NS/, she: /^P-NS/, it: /^P-[NDA]S/, they: /^P-NP/,
  his: /^P-GS/, its: /^P-GS/, their: /^P-GP/,
  her: /^P-[GDA]S/, him: /^P-[GDA]S/, them: /^P-[GDA]P/,
};

/** Each chunk of the verse that is one English pronoun and holds an αὐτός its case or number does not allow, as `<ref> '<chunk>' <Greek> <code>`; `only` limits the pronouns looked at. */
export const pronounMisfits = (ref: string, verse: Verse, only?: readonly string[]): string[] =>
  verse.e.flatMap((chunk) => {
    const words = chunk.t.split(/\s+/).filter(Boolean);
    const key = words.length === 1 ? lettersOf(words[0]) : '';
    const rule = AUTOS_CODE[key];
    if (!rule || (only && !only.includes(key))) return [];
    const held = chunk.g.map((g) => verse.g[g]).filter((w) => w.l.normalize('NFC') === 'αὐτός');
    // 'it' the object of a preposition may be a genitive ('burn on it', ἐπ᾽ αὐτοῦ, Lev 6:9); a subject, the accusative subject of an infinitive ('because they pursued', Amo 1:11)
    const before = (w: GreekWord): string | undefined => (chunk.y === 'model' ? verse.g[verse.g.indexOf(w) - 1]?.p : undefined);
    const afterPrep = (w: GreekWord): boolean => key === 'it' && /^P-GS/.test(w.p) && before(w) === 'PREP';
    const afterInfinitive = (w: GreekWord): boolean => ['he', 'she', 'they'].includes(key) && /^P-A[SP]/.test(w.p) && /^V-[0-9A-Z]*N$/.test(before(w) ?? '');
    return held.length > 0 && !held.some((w) => rule.test(w.p) || afterPrep(w) || afterInfinitive(w)) ? [`${ref} '${chunk.t}' ${held.map((w) => `${w.t} ${w.p}`).join(' ')}`] : [];
  });

/**
 * Whether a model chunk is the one a fix row made: its text, with the words Brenton supplies for a verb joined in front of it ('I am his' for the row 'am his': joinSupplied joins a pronoun that holds no
 * Greek word, as settlePronouns leaves one that held a Greek pronoun it did not agree with).
 */
export const fixChunkText = (chunkText: string, rowText: string): boolean => {
  if (chunkText === rowText) return true;
  if (!chunkText.endsWith(` ${rowText}`)) return false;
  return chunkText.slice(0, -rowText.length).split(/\s+/).filter(Boolean).every((w) => SUPPLIED_FOR_VERB.has(lettersOf(w)));
};

/**
 * Whether a model chunk is the one a fix row of one English pronoun on one Greek word made, or that chunk with the Greek word let go of because the pronoun does not agree with it (settlePronouns,
 * mw-u2w5klk.349.210: Amo 1:11 'their' on the singular αὐτοῦ): the row is read, the table has the last word.
 */
export const fixRowHeld = (chunk: EnglishChunk, row: { text: string; g: readonly number[] }): boolean =>
  chunk.y === 'model' && fixChunkText(chunk.t, row.text) && (chunk.g.join(',') === row.g.join(',') || (chunk.g.length === 0 && row.g.length === 1 && isPronounWord(lettersOf(row.text))));
