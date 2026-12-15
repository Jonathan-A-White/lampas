// scripts/lxx/choices.ts — the model's choices (layer 3) read from a choices file and joined to the words still pending
// (docs/lxx-derivation.md, 'The choices file'; story mw-u2w5klk.4). A Builder's own session reads each pending word in its verse and writes one line;
// no script calls a paid API. The runner that lists the words and checks a file as it is written is B4's (mw-u2w5klk.5, choose.ts); this is the reader every
// consumer shares: `lxx:known` scores a file against TAGNT, `lxx:release` joins the files of a book to its derived rows, `lxx:report` counts them.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DerivedWord, PendingWord, WordCandidate } from './derive';
import { pronounCode, shippedLemma } from './complete';
import { dictionaryLemma } from './parser';
import { NOTE_NAME } from './agreement';

/** unsure: the model chose among the candidates but said so; guess: its own answer, which is a guess whatever the candidates were */
export type ChoiceMark = '' | 'unsure' | 'guess';

export interface Choice {
  ref: string;
  /** TAGNT's code, a noun's semantic tags dropped */
  parsing: string;
  /** NFC; may be left out when the candidates have one lemma for that parsing */
  lemma: string;
  mark: ChoiceMark;
}

/** Tab-separated, a header row, one row a choice, a newline at the end; `#` starts a comment line. */
export const CHOICES_HEADER = ['ref', 'parsing', 'lemma', 'mark'];

export const CONFIDENCE_CHOSEN = 0.8;
export const CONFIDENCE_UNSURE = 0.5;
/** Below the unsure choice: a word drawn in the app as a guess, never quizzed (docs/sources/lxx-derivation-probe.md, 'Error checks', 3) */
export const CONFIDENCE_GUESS = 0.4;

export const NOTE_GUESS_NO_CANDIDATE = 'guess: the model answered with no candidates';
export const NOTE_GUESS_OUTSIDE = 'guess: the model chose outside the candidates';
export const NOTE_GUESS_MARKED = 'guess: marked by the model';
/**
 * A guess row a person checked against the listing (story mw-u2w5klk.600): the listing offers the row's parsing under another lemma, and the lemma the row names is the one kept (the New Testament's own, the
 * form's own spelling, another word altogether). The note is documentation: the reader and the ship ignore it, `lxx:rechoose` counts the rows that lack it.
 */
export const NOTE_GUESS_CHECKED = 'guess: checked, the listing offers this parsing under another lemma and this one is kept';
/**
 * A checked note may go on with ': <the listing's lemma and why this one is kept>' (story mw-u2w5klk.878: Ἀμαληκείτης for the listing's form-built Ἀμαληκείτος). The reason must be there: the bare note is the first form, a note that
 * only begins like it is no check.
 */
export const isCheckedNote = (note: string): boolean => note === NOTE_GUESS_CHECKED || (note.startsWith(`${NOTE_GUESS_CHECKED}: `) && note.length > NOTE_GUESS_CHECKED.length + 2 && note.trim() === note);
export const NOTE_UNSURE = 'model: unsure';

const MARKS: readonly string[] = ['', 'unsure', 'guess'];

/**
 * Whether two lemmas are one name but for a diaeresis: TBESG's Καϊνάν and TAGNT's file's Καινάν (story mw-u2w5klk.19). A choice that names the one is the other's candidate;
 * the lemma written is the candidate's. Any other difference (an accent, a breathing, a letter) stays a different lemma.
 */
export const sameLemma = (a: string, b: string): boolean => plain(dictionaryLemma(shippedLemma(a))) === plain(dictionaryLemma(shippedLemma(b))) || namedIn(a, b) || namedIn(b, a);
/**
 * Whether two lemmas are the same letters but for their case: a name the listing writes with its capital (Θαρσείς, story mw-u2w5klk.380; Δορκάς, story mw-u2w5klk.463) is the lemma a choice wrote in lower case, whether
 * the model meant the name or the common noun of the same letters (δορκάς, the gazelle, Pro 6:5, of which the New Testament has only the name).
 */
export const sameLetters = (a: string, b: string): boolean => sameLemma(a.toLowerCase(), b.toLowerCase());
const plain = (lemma: string): string => lemma.normalize('NFD').replaceAll('\u0308', '');

/**
 * Whether `one` is a spelling that a name's lemma lists: TAGNT's 'Δαυείδ, Δαυίδ, Δαβίδ' lists three, so a choice that names Δαυείδ (written when the listing also offered Δαυείδ alone, story
 * mw-u2w5klk.418) still names it. Only a lemma written with a capital: 'ὅς, ἥ' is a lemma with its feminine, not two spellings.
 */
export const namedIn = (one: string, listed: string): boolean => {
  const parts = listed.normalize('NFC').split(', ');
  const first = [...parts[0]][0] ?? '';
  return parts.length > 1 && first !== first.toLowerCase() && parts.some((p) => plain(p) === plain(one.normalize('NFC')));
};

/** The choices of one file, by reference. A malformed line or a reference twice is an error naming the line. */
export function readChoices(text: string, source = 'choices file'): Map<string, Choice> {
  const out = new Map<string, Choice>();
  let header = false;
  text.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((line, i) => {
    if (!line.trim() || line.startsWith('#')) return;
    const c = line.split('\t').map((x) => x.trim());
    if (!header) {
      header = true;
      if (c[0] === 'ref') return;
    }
    const where = `${source}, line ${i + 1}`;
    const [ref, parsing, lemma = '', mark = ''] = c;
    if (!ref || !/^[1-3A-Za-z]{3}\.\d+:\d+#\d+$/.test(ref)) throw new Error(`${where}: '${ref}' is not a reference like Gen.1:20#13`);
    if (!parsing) throw new Error(`${where}: ${ref} has no parsing`);
    if (!MARKS.includes(mark)) throw new Error(`${where}: the mark '${mark}' is not unsure or guess`);
    if (out.has(ref)) throw new Error(`${where}: ${ref} is chosen twice`);
    out.set(ref, { ref, parsing, lemma: lemma.normalize('NFC'), mark: mark as ChoiceMark });
  });
  return out;
}

/** Several files' choices as one map; a word chosen in two files is an error. */
export function readChoiceFiles(files: ReadonlyArray<{ path: string; text: string }>): Map<string, Choice> {
  const out = new Map<string, Choice>();
  for (const { path, text } of files) {
    for (const [ref, choice] of readChoices(text, path)) {
      if (out.has(ref)) throw new Error(`${path}: ${ref} is already chosen in another file`);
      out.set(ref, choice);
    }
  }
  return out;
}

function readChoiceDirWhere(dir: string, keep: (file: string) => boolean): { files: string[]; choices: Map<string, Choice> } {
  if (!existsSync(dir)) return { files: [], choices: new Map() };
  const files = readdirSync(dir)
    .filter((f) => f.endsWith('.tsv') && keep(f))
    .sort();
  const choices = readChoiceFiles(files.map((f) => ({ path: join(dir, f), text: readFileSync(join(dir, f), 'utf8') })));
  return { files, choices };
}

/** The files of a directory whose names are `<prefix>*.tsv`, in name order, read and joined; a missing directory holds none. */
export function readChoiceDir(dir: string, prefix: string): { files: string[]; choices: Map<string, Choice> } {
  return readChoiceDirWhere(dir, (f) => f.startsWith(prefix));
}

/** The second pass's files for a book: `<book>.tsv` (what lxx:choose --recheck writes) and any `<book>-*.tsv`. */
export function readRecheckDir(dir: string, book: string): { files: string[]; choices: Map<string, Choice> } {
  return readChoiceDirWhere(dir, (f) => f === `${book}.tsv` || f.startsWith(`${book}-`));
}

export interface Chosen {
  /** the pending words a choice settled, as layer 3 */
  chosen: DerivedWord[];
  /** the pending words no accepted choice settled */
  left: PendingWord[];
  /** the choices refused, each with why: a choice outside the candidates not marked a guess, a guess with no lemma, a lemma the candidates do not have for that parsing */
  refused: Array<{ ref: string; why: string }>;
  /** the references of choices for words that are not pending (settled before, or not in this book): ignored */
  unused: string[];
}

/**
 * The candidate a choice names, the one `applyChoices` settles the word with (story mw-u2w5klk.555 shares it with lxx:rechoose): the first candidate that reads the choice's parsing and has its lemma
 * (a lemma written as the candidate has it, or one spelling of a name it lists, or none named), else the first whose lemma has the choice's letters but for their case (a name the listing now writes with its capital,
 * θαρσείς is Θαρσείς, Jon 1:3, story mw-u2w5klk.380). A choice that wrote `ἐγώ S-1SGSN` (TAGNT's possessive code, which the listing now has as `ἐγώ P-1GS`, story mw-u2w5klk.393) reads that candidate too.
 */
export function candidateOf(word: Pick<PendingWord, 'candidates'>, pick: Pick<Choice, 'parsing' | 'lemma'>): WordCandidate | undefined {
  const named = (c: WordCandidate): boolean => !pick.lemma || sameLemma(c.lemma, pick.lemma);
  const lettersOf = (c: WordCandidate): boolean => !pick.lemma || sameLetters(c.lemma, pick.lemma);
  const reads = (c: WordCandidate): boolean => c.morph === pick.parsing || pronounCode(c.lemma, pick.parsing) === c.morph;
  return word.candidates.find((c) => named(c) && reads(c)) ?? word.candidates.find((c) => lettersOf(c) && reads(c));
}

/**
 * Each pending word with a choice becomes a layer-3 word. The choice must be among the word's candidates (the candidate with that parsing, and that
 * lemma when the file names one; the first by support when the file names none and the candidates hold several lemmas for the parsing), else it must be
 * marked a guess; a word with no candidates takes any choice, which is a guess, and a guess names its lemma (or the candidates have one lemma between them). A guess is 0.4 sure, an unsure choice 0.5,
 * a choice 0.8. A refused choice leaves its word pending.
 */
export function applyChoices(pending: readonly PendingWord[], choices: ReadonlyMap<string, Choice>): Chosen {
  const chosen: DerivedWord[] = [];
  const left: PendingWord[] = [];
  const refused: Chosen['refused'] = [];
  const seen = new Set<string>();
  for (const word of pending) {
    const pick = choices.get(word.ref);
    if (!pick) {
      left.push(word);
      continue;
    }
    seen.add(word.ref);
    // a choice written when the listing offered `ἐγώ S-1SGSN` (TAGNT's possessive code of the pronoun) names a reading the listing now has as `ἐγώ P-1GS` (complete.ts `personal`, story
    // mw-u2w5klk.393): it still settles the word, in the candidates' order as before, and ships the reading the listing has, `ἐγώ P-1GS` (story mw-u2w5klk.349.211: the lemma ἐγώ or σύ with a possessive
    // S- tag is no reading, and the old code shipped for 59 words of the Septuagint)
    const named = (c: WordCandidate): boolean => !pick.lemma || sameLemma(c.lemma, pick.lemma);
    const hit = candidateOf(word, pick);
    if (hit && pick.mark !== 'guess') {
      // a word the listing marked 'a name in the New Testament: lower case here' (agreement.ts NOTE_NAME) is Swete's lower-case form, of which the New Testament has only the name: a row that names it in lower case
      // (Pro.6:5#4 δορκάς, the gazelle) is the common noun and ships the lemma it wrote, not the name's capital (story mw-u2w5klk.479). A name the listing wrote with its capital has no such note (Θαρσείς, Jon.1:3#7)
      const common = !!pick.lemma && word.notes.includes(NOTE_NAME) && !named(hit) && pick.lemma === pick.lemma.toLowerCase();
      chosen.push({
        ref: word.ref,
        // a choice that named one spelling of a name the candidate lists (Δαυείδ for 'Δαυείδ, Δαυίδ, Δαβίδ') ships the lemma it wrote, as it always did
        lemma: shippedLemma(common || (pick.lemma && namedIn(pick.lemma, hit.lemma)) ? pick.lemma : hit.lemma),
        morph: hit.morph,
        layer: 3,
        confidence: pick.mark === 'unsure' ? CONFIDENCE_UNSURE : CONFIDENCE_CHOSEN,
        candidates: word.candidates,
        notes: [...word.notes, ...(pick.mark === 'unsure' ? [NOTE_UNSURE] : [])],
      });
      continue;
    }
    // a word whose candidates are all readings added beside (complete.ts: a name from its form, a respelling, a paradigm reading) is a word with no candidate of its own: a row written when the listing said 'no candidate'
    // (Isa 18:1#7 Αἰθιοπία, unmarked) is still a choice, as it was (story mw-u2w5klk.380)
    const noCandidates = word.candidates.every((c) => c.beside);
    if (!hit && !noCandidates && pick.mark !== 'guess') {
      refused.push({ ref: word.ref, why: `${pick.parsing}${pick.lemma ? ` ${pick.lemma}` : ''} is outside the candidates and not marked a guess` });
      left.push(word);
      continue;
    }
    // the lemma a guess takes when it names none: the one lemma of the word's own candidates; readings added beside them (Morpheus's, the vocative's: complete.ts) are not counted, so a
    // guess written before they were offered keeps its row (story mw-u2w5klk.287)
    const own = word.candidates.filter((c) => !c.beside);
    const only = new Set((own.length ? own : word.candidates).map((c) => c.lemma));
    const lemma = pick.lemma || hit?.lemma || (only.size === 1 ? [...only][0] : undefined);
    if (!lemma) {
      refused.push({ ref: word.ref, why: 'a guess names its lemma' });
      left.push(word);
      continue;
    }
    chosen.push({
      ref: word.ref,
      lemma: shippedLemma(lemma),
      // a guess that names ἐγώ or σύ with TAGNT's possessive code (Gen 13:8#25 μοῦ) is the personal pronoun too (story mw-u2w5klk.349.211)
      morph: pronounCode(lemma, pick.parsing) ?? pick.parsing,
      layer: 3,
      confidence: CONFIDENCE_GUESS,
      candidates: word.candidates,
      notes: [...word.notes, hit ? NOTE_GUESS_MARKED : noCandidates ? NOTE_GUESS_NO_CANDIDATE : NOTE_GUESS_OUTSIDE],
    });
  }
  return { chosen, left, refused, unused: [...choices.keys()].filter((ref) => !seen.has(ref)) };
}

/**
 * One line for each unused choice (applyChoices `unused`): a row for a word that is not pending (the caller says with and without the Morpheus cache, release.ts unusedChoices), because the derivation settled the word since the row was written or its reference is not in the book.
 * Such a row is dead weight (it ships nothing, applyChoices ignores it) and hides which rows still matter, so lxx:release prints these lines and tests/unit/lxx-choices-unused.test.ts fails on any
 * (story mw-u2w5klk.459). A row is removed from its file; the word's answer is the derivation's.
 */
export function unusedChoiceLines(unused: readonly string[], choices: ReadonlyMap<string, Choice>): string[] {
  return unused.map((ref) => {
    const row = choices.get(ref);
    return `unused choice ${ref}${row ? ` (${row.parsing}${row.lemma ? ` ${row.lemma}` : ''})` : ''}: its word is not pending`;
  });
}

/** Whether a word of layer 3 is a guess (drawn with a mark in the app, never quizzed). */
export const isGuess = (w: Pick<DerivedWord, 'layer' | 'notes'>): boolean => w.layer === 3 && w.notes.some((n) => n.startsWith('guess:'));
