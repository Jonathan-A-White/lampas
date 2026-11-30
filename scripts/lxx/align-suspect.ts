// scripts/lxx/align-suspect.ts — the aligner's SUSPECT pairs (story mw-u2w5klk.349.74; docs/lxx-align.md, 'A pairing pass').
// The model pass re-chooses remainders and never an aligner pair, so a pair the aligner made that is wrong used to be found at the close of a pass, as a bug (12 of the 31 under mw-u2w5klk.349). The pass now
// answers each one while the chapter is in front of it: `lxx:align-choose --list` marks them, `--from` takes an `ok` or a `fix` for each and refuses a chapter with one unanswered. This is the one place that says
// which pair is suspect; tests/unit/lxx-align-low-confidence.test.ts, align-expect.ts (placePairs) and align-choose.ts read it. Three kinds, each an aligner chunk (y 'align') of ONE Greek word:
//   place     a noun, adjective, verb or adverb at c below 0.6 (SURE) whose English no gloss or definition of its lemma in the shipped lexicon says: an English word given the Greek word at the same place, and no more
//   function  any other Greek word but an article at c below 0.6 whose English neither the lexicon's entry nor the curated table says, or that sits more than FUNCTION_REACH English words from its place
//   gloss     a pair of any Greek word at c 0.6 or above that sits more than GLOSS_REACH English words from its place: a gloss match outside its phrase ('water-pot,' on ποτιῶ, 'you' on the σου of 'your camels')
// An article pairs only with 'the', by its place, at 0.55; a 'the' on the next article's word opens a Greek article's sheet either way, so no article is suspect.
import type { Chapter, EnglishChunk, GreekWord, Verse } from '../../src/data/chapter';
import { curatedRenders, lettersOf, stemOf, SUPPLIED_FOR_VERB, SURE } from './align';

export type Lexicon = Record<string, { g: string; d: string }>;
export type SuspectKind = 'place' | 'function' | 'gloss';

/** English words from its place that make a pair of a function word under SURE suspect, and one at SURE or above. */
export const FUNCTION_REACH = 5;
export const GLOSS_REACH = 8;

export interface Suspect {
  /** the verse, `Gen.27:12`, as the model's file has it */
  ref: string;
  chapter: number;
  verse: number;
  /** the English word of the chunk, as the verse has it */
  text: string;
  /** the position of the Greek word in the verse's `g` */
  g: number;
  kind: SuspectKind;
  /** why it is suspect, in a few words, for the listing */
  why: string;
  /** `chapter:verse English @position`, the form the sidecar's `placePairs` names a pair by */
  key: string;
}

const isContent = (w: GreekWord): boolean => /^(N|A|V)-/.test(w.p) || w.p === 'ADV';
const isArticle = (w: GreekWord): boolean => w.p.startsWith('T-');
const stemsOf = (text: string): Set<string> => new Set(text.split(/[^\p{L}]+/u).map(lettersOf).filter((x) => x.length > 1).map(stemOf));
const wordCount = (t: string): number => t.split(/\s+/).filter(Boolean).length;
const capital = (code: string): string => code.charAt(0).toUpperCase() + code.slice(1);

/** Whether the lexicon's entry of the Greek word (the gloss `g` and the definition `d`), or where `table` is set the curated table (align.ts: how Brenton renders a function word), says the English. */
function renders(word: GreekWord, english: string, lexicon: Lexicon, table: boolean): boolean {
  const entry = lexicon[word.l];
  const said = stemsOf(`${entry?.g ?? ''} ${entry?.d ?? ''}`);
  const stem = stemOf(lettersOf(english));
  if (said.has(stem) || (stem.length > 3 && [...said].some((s) => s.startsWith(stem.slice(0, 4))))) return true;
  return table && curatedRenders(word.l, stem);
}

/** How many English words the chunk's middle is from the place of its Greek word, the verse's Greek words spread over its English words. */
export function reachOf(verse: Pick<Verse, 'g' | 'e'>, chunkIndex: number): number {
  const sizes = verse.e.map((c) => wordCount(c.t));
  const total = sizes.reduce((a, b) => a + b, 0);
  const chunk = verse.e[chunkIndex];
  const before = sizes.slice(0, chunkIndex).reduce((a, b) => a + b, 0);
  const middle = before + sizes[chunkIndex] / 2;
  const place = ((chunk.g[0] + 0.5) / Math.max(verse.g.length, 1)) * total;
  return Math.abs(middle - place);
}

/** The suspect pairs of a chapter as the aligner leaves it (the chapter `lxx:align-choose` lists, or a shipped one: a chunk the model or a fix made is never one), in verse order. */
export function suspectPairs(chapter: Pick<Chapter, 'code' | 'chapter' | 'verses'>, lexicon: Lexicon): Suspect[] {
  const out: Suspect[] = [];
  for (const verse of chapter.verses) {
    verse.e.forEach((chunk: EnglishChunk, i) => {
      if (chunk.y !== 'align' || chunk.c === undefined || chunk.g.length !== 1) return;
      const word = verse.g[chunk.g[0]];
      if (!word || isArticle(word)) return;
      let kind: SuspectKind | undefined;
      let why = '';
      if (chunk.c < SURE) {
        if (isContent(word)) {
          // the words Brenton supplies for a verb ('I will', 'you shall') are a lead chunk that points at the verb's Greek word by design (joinSupplied)
          if (chunk.t.split(/\s+/).every((w) => SUPPLIED_FOR_VERB.has(lettersOf(w)))) return;
          if (!renders(word, chunk.t, lexicon, false)) {
            kind = 'place';
            why = `by place; ${word.l} is not said '${lettersOf(chunk.t)}'`;
          }
        } else {
          const reach = reachOf(verse, i);
          if (!renders(word, chunk.t, lexicon, true)) {
            kind = 'function';
            why = `${word.l} is not said '${lettersOf(chunk.t)}'`;
          } else if (reach > FUNCTION_REACH) {
            kind = 'function';
            why = `${Math.round(reach)} words from its place`;
          }
        }
      } else {
        const reach = reachOf(verse, i);
        if (reach > GLOSS_REACH) {
          kind = 'gloss';
          why = `${Math.round(reach)} words from its place`;
        }
      }
      if (kind) out.push({ ref: `${capital(chapter.code)}.${chapter.chapter}:${verse.n}`, chapter: chapter.chapter, verse: verse.n, text: chunk.t, g: chunk.g[0], kind, why, key: `${chapter.chapter}:${verse.n} ${chunk.t} @${chunk.g[0]}` });
    });
  }
  return out;
}

/** The pairs by place alone, in the sidecar's form: what `placePairs` of align-expect.ts has always given. */
export const placeKeys = (chapter: Pick<Chapter, 'code' | 'chapter' | 'verses'>, lexicon: Lexicon): string[] => suspectPairs(chapter, lexicon).filter((s) => s.kind === 'place').map((s) => s.key);

/** The count line of a chapter: `suspect pairs: 0`, or `suspect pairs: 7 (4 place, 2 function, 1 gloss)`. */
export function suspectCountLine(suspects: readonly Suspect[]): string {
  if (suspects.length === 0) return 'suspect pairs: 0';
  const kinds = (['place', 'function', 'gloss'] as const).map((k) => [k, suspects.filter((s) => s.kind === k).length] as const).filter(([, n]) => n > 0);
  return `suspect pairs: ${suspects.length} (${kinds.map(([k, n]) => `${n} ${k}`).join(', ')})`;
}
