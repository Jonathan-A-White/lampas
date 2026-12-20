// scripts/lxx/align-suspect.ts — the aligner's SUSPECT pairs (story mw-u2w5klk.349.74; docs/lxx-align.md, 'A pairing pass').
// The model pass re-chooses remainders and never an aligner pair, so a pair the aligner made that is wrong used to be found at the close of a pass, as a bug (12 of the 31 under mw-u2w5klk.349). The pass now
// answers each one while the chapter is in front of it: `lxx:align-choose --list` marks them, `--from` takes an `ok` or a `fix` for each and refuses a chapter with one unanswered. This is the one place that says
// which pair is suspect; tests/unit/lxx-align-low-confidence.test.ts, align-expect.ts (placePairs) and align-choose.ts read it. Five kinds, each an aligner chunk (y 'align') of ONE Greek word; the first three:
//   place     a noun, adjective, verb or adverb at c below 0.6 (SURE) whose English no gloss or definition of its lemma in the shipped lexicon says: an English word given the Greek word at the same place, and no more
//   function  any other Greek word but an article at c below 0.6 whose English neither the lexicon's entry nor the curated table says, or that sits more than FUNCTION_REACH English words from its place
//   gloss     a pair of any Greek word at c 0.6 or above that sits more than GLOSS_REACH English words from its place: a gloss match outside its phrase ('water-pot,' on ποτιῶ, 'you' on the σου of 'your camels')
// Two kinds more (story mw-u2w5klk.854, fold of mw-u2w5klk.349.54, .101, .102, .112, .113, .136: a small word on a neighbour's Greek that no kind above marked, the English being one the Greek lemma does render):
//   owner     the pair's English may belong to another Greek word of the verse: a function word at c below 0.6 whose twin of its lemma holds no English and stands nearer to it, or that runs against the Greek's order with another
//             pair by place of the same lemma ('he' on the wrong αὐτοῦ); or any Greek content word with no English that says the English better than the pair's own ('horsemen,' on ἵππος while ἱππεύς has none)
//   phrase    the pair is a particle of its English phrase ('out,' 'from' 'up' 'to') on a Greek content word whose entry says a word of a chunk with no Greek next to it ('Cry', 'thence'): the Greek word is on the tail of its phrase
// An article pairs only with 'the', by its place, at 0.55; a 'the' on the next article's word opens a Greek article's sheet either way, so no article is suspect.
import type { Chapter, EnglishChunk, GreekWord, Verse } from '../../src/data/chapter';
import { curatedRenders, FUNCTION_ENGLISH, lettersOf, stemOf, SUPPLIED_FOR_VERB, SURE } from './align';

export type Lexicon = Record<string, { g: string; d: string }>;
export type SuspectKind = 'place' | 'function' | 'gloss' | 'owner' | 'phrase';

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

/**
 * How well the lexicon's entry of the Greek word says the English: 0 not at all, 100 by the same stem, else the letters its stem shares with an entry's word that begins like it (4 or more: 'horse' of ἵππος, 6 for the
 * 'horseman' of ἱππεύς, against 'horsemen'). Two Greek words that both say an English word are told apart by it: the one that says it better owns it.
 */
function strength(word: GreekWord, english: string, lexicon: Lexicon): number {
  const entry = lexicon[word.l];
  const said = stemsOf(`${entry?.g ?? ''} ${entry?.d ?? ''}`);
  const stem = stemOf(lettersOf(english));
  if (said.has(stem)) return 100;
  if (stem.length < 4) return 0;
  let best = 0;
  for (const s of said) {
    if (!s.startsWith(stem.slice(0, 4))) continue;
    let n = 4;
    while (n < s.length && n < stem.length && s[n] === stem[n]) n++;
    best = Math.max(best, n);
  }
  return best;
}

/** The English words of the verse. */
const totalOf = (verse: Pick<Verse, 'e'>): number => verse.e.reduce((a, c) => a + wordCount(c.t), 0);
/** Where the middle of the chunk stands among the English words of the verse. */
const placeOf = (verse: Pick<Verse, 'e'>, chunkIndex: number): number => verse.e.slice(0, chunkIndex).reduce((a, c) => a + wordCount(c.t), 0) + wordCount(verse.e[chunkIndex].t) / 2;

/**
 * How many English words the chunk's middle is from where its neighbours put its Greek word (mw-u2w5klk.349.206). The Greek words either side of its own that some other chunk holds stand at places of the English:
 * the pair is where they say when it lies between them (in whichever order Brenton has them), else its reach is the words to the nearer; with a neighbour on one side only, the words it lies before or after it
 * wrongly, or on its right side the nearer of the neighbour and the even spread (Genesis 29:6's `they`, eleven words after its one neighbour, is still out of place); with none, the Greek words spread evenly over the English. The even spread alone flagged a run of correct pairs after a long supplied lead (Genesis 37:32: `and` to `no.`, 11 to 24 words from their place).
 */
export function reachOf(verse: Pick<Verse, 'g' | 'e'>, chunkIndex: number): number {
  const chunk = verse.e[chunkIndex];
  const at = placeOf(verse, chunkIndex);
  const own = chunk.g[0];
  // the nearest Greek word each side that another chunk holds, and where that chunk stands
  const standing = (step: 1 | -1): number | undefined => {
    for (let k = own + step; k >= 0 && k < verse.g.length; k += step) {
      const held = verse.e.findIndex((c, j) => j !== chunkIndex && c.g.includes(k));
      if (held >= 0) return placeOf(verse, held);
    }
    return undefined;
  };
  const before = standing(-1);
  const after = standing(1);
  if (before !== undefined && after !== undefined) return Math.max(0, Math.min(before, after) - at, at - Math.max(before, after));
  const spread = Math.abs(at - ((own + 0.5) / Math.max(verse.g.length, 1)) * totalOf(verse));
  const only = before ?? after;
  if (only === undefined) return spread;
  // one neighbour only: a pair on the wrong side of it is out by that much; on the right side it is where the neighbour or the even spread puts it, whichever is nearer
  const wrong = before !== undefined ? only - at : at - only;
  return wrong > 0 ? wrong : Math.min(spread, Math.abs(at - only));
}

/** The English particles that end a phrase of a Greek word: 'cry out', 'from thence', 'went up', 'came to pass'. */
const PHRASE_TAIL = new Set(['out', 'up', 'down', 'forth', 'away', 'off', 'back', 'from', 'to', 'on', 'over', 'in', 'into', 'with', 'about']);

/** The words of a chunk that stand for something: the English function words ('the', 'of', 'and') are left out. */
const meaningful = (text: string): string[] => text.split(/\s+/).map(lettersOf).filter((w) => w.length > 2 && !FUNCTION_ENGLISH.has(w));

/**
 * Another Greek word of the verse may own the English (mw-u2w5klk.854: 'he' on the wrong αὐτοῦ, 'horsemen,' on ἵππος while ἱππεύς has no English, 'host' on ἐναντίας while στρατιά has none):
 *   - a function word at c below 0.6 (a pair by place) whose lemma stands again in the verse: the lexicon says the English of either of them, and the place does not tell which;
 *   - a pair of any Greek word whose English another Greek word of the verse that no chunk holds says better (the same stem, or more letters of it) than the pair's own.
 */
function neighbourOwns(verse: Pick<Verse, 'g' | 'e'>, chunkIndex: number, chunk: EnglishChunk, word: GreekWord, lexicon: Lexicon): { kind: SuspectKind; why: string } | undefined {
  const held = new Set(verse.e.flatMap((c) => c.g));
  if (chunk.c !== undefined && chunk.c < SURE && !isContent(word)) {
    // the twin that no chunk holds and whose place is nearer the English than the pair's own Greek word
    const away = (k: number): number => Math.abs(placeOf(verse, chunkIndex) - ((k + 0.5) / Math.max(verse.g.length, 1)) * totalOf(verse));
    const twin = verse.g.findIndex((w, k) => k !== chunk.g[0] && w.l === word.l && !held.has(k) && away(k) < away(chunk.g[0]));
    if (twin >= 0) return { kind: 'owner', why: `${word.l} stands again at ${twin}, with no English, nearer to it` };
    // two pairs by place of the one lemma that run against the Greek's order: the English may have swapped places
    const crossed = verse.e.findIndex((c, j) => j !== chunkIndex && c.g.length === 1 && c.y === 'align' && c.c !== undefined && c.c < SURE && c.g[0] !== chunk.g[0] && verse.g[c.g[0]]?.l === word.l && (j < chunkIndex) !== (c.g[0] < chunk.g[0]));
    if (crossed >= 0) return { kind: 'owner', why: `${word.l} twice, in the other order than the Greek ('${verse.e[crossed].t}' on ${verse.e[crossed].g[0]})` };
  }
  // the pair's own Greek word says it by a table or a longer entry; a Greek content word with no English that says it better may be the owner
  const own = Math.max(strength(word, chunk.t, lexicon), !isContent(word) && curatedRenders(word.l, stemOf(lettersOf(chunk.t))) ? 100 : 0);
  for (let k = 0; k < verse.g.length; k++) {
    const w = verse.g[k];
    if (held.has(k) || !isContent(w) || w.l === word.l) continue;
    if (strength(w, chunk.t, lexicon) > own) return { kind: 'owner', why: `${w.l} at ${k}, which has no English, says '${lettersOf(chunk.t)}' better than ${word.l}` };
  }
  return undefined;
}

/**
 * The rest of a phrase stands unpaired next to the pair (mw-u2w5klk.854: 'out,' on the βοᾶτε of 'Cry out', 'from' on the ἐκεῖθεν of 'from thence'): the pair is a particle of the English ('out', 'from', 'up', 'to')
 * and the chunk before or after it that holds no Greek has a word the lexicon's entry of the Greek word says, so the aligner paired the Greek word to the tail of its phrase.
 */
function restOfPhrase(verse: Pick<Verse, 'g' | 'e'>, chunkIndex: number, chunk: EnglishChunk, word: GreekWord, lexicon: Lexicon): { kind: SuspectKind; why: string } | undefined {
  // a Greek function word's entry says whole phrases ('in things'), which is no sign that a word next to it was left out
  if (!isContent(word) || !PHRASE_TAIL.has(lettersOf(chunk.t))) return undefined;
  // the next chunk or the one after, over a small word between ('Cry' not 'out')
  for (const next of [verse.e[chunkIndex - 1], verse.e[chunkIndex + 1], verse.e[chunkIndex - 2], verse.e[chunkIndex + 2]]) {
    if (!next || next.g.length > 0) continue;
    const said = meaningful(next.t).find((w) => strength(word, w, lexicon) === 100);
    if (said) return { kind: 'phrase', why: `${word.l} says '${said}', which stands next to it with no Greek` };
  }
  return undefined;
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
      if (!kind) {
        const found = neighbourOwns(verse, i, chunk, word, lexicon) ?? restOfPhrase(verse, i, chunk, word, lexicon);
        if (found) ({ kind, why } = found);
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
  const kinds = (['place', 'function', 'gloss', 'owner', 'phrase'] as const).map((k) => [k, suspects.filter((s) => s.kind === k).length] as const).filter(([, n]) => n > 0);
  return `suspect pairs: ${suspects.length} (${kinds.map(([k, n]) => `${n} ${k}`).join(', ')})`;
}
