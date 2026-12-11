// scripts/lxx/rechoose.ts — npm run lxx:rechoose -- <book>... [--spellings]
// A guess row of data/lxx/choices/ is written when the listing lacked the reading the model chose (a name the rules did not read, a form no layer offered); a later rule offers it, and the row stays a guess:
// 0.40, drawn with a mark in the app and never quizzed, though the listing now holds the very reading (story mw-u2w5klk.555, a finding of mw-u2w5klk.548: 1,753 such rows in 22 books).
// This derives each named book with its Morpheus cache and turns each guess row whose lemma and parsing are now a candidate into a chosen row (0.80, no mark, no note), the way lxx:choose would
// write it had the listing offered it then. Every other line of the file is left byte for byte: the header, the comments, the chosen and the unsure rows, and a row the model itself marked `guess`
// (note 'guess: marked by the model'; the model chose the guess though it saw the reading). Which candidate a row names is `candidateOf` (choices.ts), the rule the ship settles the word by, and a
// rewritten row is held against that ship (`applyChoices` must settle its word with the candidate's parsing, unmarked), so the book ships the lemma and parsing it did, at the chosen confidence.
// A row that names the lemma under another spelling (Σίν for the form's own Σείν, Ἰσμαηλίτης for Ἰσμαηλείτης, Σαρουΐα for Σαρουία) is counted always and rewritten with the listing's spelling only under
// `--spellings`: that changes the lemma the word ships. A spelling is the same letters but for ι for ει (the Septuagint's own spelling of Σείν, Ἰσμαηλείτης) and, in a name in -ίτις or -ίτης, a circumflex on the ι for the listing's acute (Μωαβῖτις, Μωαβεῖτις for Μωαβείτις, story mw-u2w5klk.806); another accent, a doubled letter (Σάρρα, Σάρα), a changed ending, another word or a name
// written in lower case is another lemma, never this rule's.
// A row that names another lemma than the listing's for its parsing (ἥκατε V-AAI-2P guessed ἥκω while Morpheus offers ἵημι, Gen.42:7#20; story mw-u2w5klk.600) is never rewritten: which of the two is the word is a person's to say
// (TAGNT's own lemma, the form's spelling, another word). It is counted always, as 'unchecked', until the row's note is `NOTE_GUESS_CHECKED`: the person who looked wrote the note, and the row stays a guess.
// No paid API is called; the files are rewritten in place and a second run changes nothing.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { derivedBook, type RunOptions } from './batches';
import { applyChoices, candidateOf, CONFIDENCE_CHOSEN, isGuess, NOTE_GUESS_CHECKED, NOTE_GUESS_MARKED, type Choice } from './choices';
import { OUT_DIR, type DerivedWord, type PendingWord, type WordCandidate } from './derive';
import { pronounCode, shippedLemma } from './complete';
import { requireSources } from './sources';

const REF = /^[1-3A-Za-z]{3}\.\d+:\d+#\d+$/;

/**
 * A lemma with ι for ει, and the circumflex on the ι of a name in -ίτις or -ίτης as the acute the listing gives it, its other accents, breathings and diaereses left where they stand: Σίν and Σείν are one
 * spelling, Μωαβῖτις, Μωαβεῖτις and Μωαβείτις are one (the listing writes the acute, Μωαβείτις; a circumflex there is the short endings' accent, Μωαβεῖτιν, carried over to the lemma, story mw-u2w5klk.806),
 * and Ὠνάς and Ὠνᾶς are not, nor Σάρρα and Σάρα, nor Χεβρών and Χεβρῶν.
 * An accent elsewhere is no spelling: the listing's accent for a name no lexicon has is the parser's own guess from the form, and as likely wrong as the model's. The case is kept: Χούς and χοῦς are two lemmas.
 */
const letters = (lemma: string): string =>
  lemma
    .normalize('NFD')
    .replace(/ι\u0342(?=τ(?:ις|ης)$)/u, 'ι\u0301')
    .replace(/ει/g, 'ι');

/** Whether `guess` and `listed` are one lemma spelt two ways (see the file's note). */
export const spellingOf = (guess: string, listed: string): boolean => letters(guess) === letters(listed);

/** One row rewritten. */
export interface RechoseChange {
  ref: string;
  before: string;
  after: string;
  /** the row named the lemma under another spelling, and takes the listing's */
  spelling: boolean;
}

export interface Rechosen {
  /** the file's text with its rewritten rows */
  text: string;
  /** the rows rewritten */
  changed: RechoseChange[];
  /** the guess rows whose parsing is a candidate under another spelling of their lemma, rewritten or not (`--spellings` rewrites them) */
  spellings: RechoseChange[];
  /** the guess rows the model marked itself, whose reading is a candidate: left as they are */
  marked: number;
  /** the guess rows whose reading only Morpheus's cache offers: left as they are, so a host without the cache ships them as the Laptop does (story mw-u2w5klk.557) */
  cacheOnly: number;
  /** the guess rows whose parsing is a candidate under another lemma (not a spelling of theirs) that no person has checked: left as they are, listed for a person */
  others: RechoseOther[];
}

/** One guess row that names another lemma than the listing's for its parsing. */
export interface RechoseOther {
  ref: string;
  row: string;
  /** the lemmas the listing offers that parsing under */
  listed: string[];
}

export interface RechoseOptions {
  /** also rewrite a row whose lemma is another spelling of a candidate's */
  spellings?: boolean;
}

const rowText = (cols: readonly string[]): string => cols.join('\t');

/**
 * One choices file with each guess row the listing now offers rewritten as a chosen row. `pending` is the book's pending words by reference; a row for a word that is not pending (settled since) is left alone.
 * The row's parsing becomes the candidate's code (a possessive code of ἐγώ is the personal pronoun's, P-1GS), its lemma stays as it was when the ship still settles the word with it and is the candidate's
 * otherwise, and its confidence, mark and note are those of a chosen row.
 */
export function rechooseText(text: string, pending: ReadonlyMap<string, PendingWord>, options: RechoseOptions = {}): Rechosen {
  const changed: RechoseChange[] = [];
  const spellings: RechoseChange[] = [];
  const others: RechoseOther[] = [];
  let marked = 0;
  let cacheOnly = 0;
  const lines = text.split('\n').map((line) => {
    const c = line.split('\t');
    if (c.length !== 6 || !REF.test(c[0]) || c[3] !== 'guess') return line;
    const word = pending.get(c[0]);
    if (!word) return line;
    const pick: Choice = { ref: c[0], parsing: c[1], lemma: c[2].normalize('NFC'), mark: 'guess' };
    let hit = candidateOf(word, pick);
    let spelling = false;
    if (!hit) {
      const reads = (x: WordCandidate): boolean => x.morph === pick.parsing || pronounCode(x.lemma, pick.parsing) === x.morph;
      const another = word.candidates.filter((x) => reads(x) && spellingOf(pick.lemma, x.lemma));
      // one lemma between them: Καρμήλιος reads Καρμηλίος and not Καρμηλίας
      if (new Set(another.map((x) => x.lemma)).size !== 1) {
        const listed = [...new Set(word.candidates.filter(reads).map((x) => x.lemma))];
        if (listed.length > 0 && c[5] !== NOTE_GUESS_CHECKED) others.push({ ref: c[0], row: line, listed });
        return line;
      }
      hit = another[0];
      spelling = true;
    }
    // a reading that only Morpheus's cache offers: as a chosen row it is outside the candidates of a host with no cache, which refuses it and holds its chapter (Jos 9: διαθῶμαι, πορεύθητε, ὤμοσαν;
    // tests/unit/lxx-ship-jos-chapters.test.ts), where a guess row ships there as on the Laptop
    if (hit.source === 'morpheus') {
      cacheOnly++;
      return line;
    }
    if (c[5] === NOTE_GUESS_MARKED) {
      if (!spelling) marked++;
      return line;
    }
    // the row as a chosen row would settle the word: the candidate's parsing, unmarked
    const settledBy = (lemma: string): DerivedWord | undefined => {
      const got = applyChoices([word], new Map([[pick.ref, { ...pick, parsing: hit!.morph, lemma, mark: '' as const }]]));
      const one = got.refused.length === 0 && got.chosen.length === 1 ? got.chosen[0] : undefined;
      return one && !isGuess(one) && one.morph === hit!.morph && one.confidence === CONFIDENCE_CHOSEN ? one : undefined;
    };
    // the row keeps the lemma it wrote when the ship settles the word with the lemma it shipped as a guess (an exact lemma, one spelling of a name the candidate lists, a lower-case common noun). A row that
    // would ship another lemma (the candidate's diaeresis, accent or ει) is a spelling row, whose rewrite takes the candidate's lemma
    const kept = !spelling && settledBy(pick.lemma)?.lemma === shippedLemma(pick.lemma);
    // a lemma that differs from the candidate's by case alone and is not kept is no spelling: the ship would take the listing's case (a name's δαβείρ for Δαβείρ, a common noun's Ἀντιλήμπτωρ for ἀντιλήμπτωρ),
    // the worse lemma, so the row stays a guess with the lemma it shipped (story mw-u2w5klk.557)
    if (!kept && hit.lemma.normalize('NFC') !== pick.lemma && hit.lemma.normalize('NFC').toLowerCase() === pick.lemma.toLowerCase()) return line;
    if (!kept) spelling = true;
    const lemma = kept ? pick.lemma : hit.lemma;
    if (!settledBy(lemma)) return line;
    const after = rowText([c[0], hit.morph, lemma, '', CONFIDENCE_CHOSEN.toFixed(2), '']);
    const change: RechoseChange = { ref: c[0], before: line, after, spelling };
    if (spelling) spellings.push(change);
    if (spelling && !options.spellings) return line;
    changed.push(change);
    return after;
  });
  return { text: lines.join('\n'), changed, spellings, marked, cacheOnly, others };
}

export const RECHOOSE_USAGE = 'usage: npm run lxx:rechoose -- <book>... [--spellings]';

export interface RechoseBook {
  book: string;
  /** the files rewritten */
  files: string[];
  changed: RechoseChange[];
  /** guess rows still naming a candidate under another spelling of their lemma (a run without --spellings leaves them) */
  spellings: number;
  marked: number;
  /** guess rows whose reading only the Morpheus cache offers, left as they are */
  cacheOnly: number;
  /** the guess rows naming another lemma than the listing's for their parsing that no person has checked, by reference and the lemmas listed */
  others: RechoseOther[];
}

/** The books named on the command line, the flags apart. */
export function parseRechooseArgs(argv: readonly string[]): { books: string[]; spellings: boolean } {
  const flags = argv.filter((a) => a.startsWith('--'));
  const unknown = flags.filter((f) => f !== '--spellings');
  const books = argv.filter((a) => !a.startsWith('--')).map((b) => b.toLowerCase());
  if (books.length === 0 || unknown.length > 0) throw new Error(RECHOOSE_USAGE);
  return { books, spellings: flags.includes('--spellings') };
}

export async function runRechoose(argv: readonly string[], options: RunOptions = {}): Promise<RechoseBook[]> {
  const { outDir = OUT_DIR, log = () => {} } = options;
  const args = parseRechooseArgs(argv);
  const out: RechoseBook[] = [];
  for (const book of args.books) {
    const result = await derivedBook(book, options);
    const pending = new Map(result.pending.map((w) => [w.ref, w]));
    const dir = join(outDir, 'choices');
    const files = readdirSync(dir).filter((f) => f.startsWith(`${book}-`) && f.endsWith('.tsv')).sort();
    if (files.length === 0) throw new Error(`lxx:rechoose: no choices file for ${book} under ${dir}`);
    const done: RechoseBook = { book, files: [], changed: [], spellings: 0, marked: 0, cacheOnly: 0, others: [] };
    for (const f of files) {
      const path = join(dir, f);
      const got = rechooseText(readFileSync(path, 'utf8'), pending, { spellings: args.spellings });
      done.marked += got.marked;
      done.cacheOnly += got.cacheOnly;
      done.others.push(...got.others);
      done.spellings += got.spellings.filter((s) => !got.changed.includes(s)).length;
      if (got.changed.length === 0) continue;
      writeFileSync(path, got.text);
      done.files.push(path);
      done.changed.push(...got.changed);
      for (const c of got.changed.filter((x) => x.spelling)) log(`  ${c.ref}: ${c.before.split('\t')[2]} is ${c.after.split('\t')[2]}`);
    }
    // the count after the run, by the same derive: what this run would still rewrite
    let left = 0;
    for (const f of files) left += rechooseText(readFileSync(join(dir, f), 'utf8'), pending, { spellings: args.spellings }).changed.length;
    log(
      `${book}: ${done.changed.length} guess rows rechosen in ${done.files.length} files (${done.changed.filter((c) => c.spelling).length} under the listing's spelling of the lemma); ` +
        `${done.marked} marked by the model stay; ${done.cacheOnly} name a reading only the Morpheus cache offers and stay; ${done.spellings} name another spelling and stay; ${left} such guess rows left; ${done.others.length} name another lemma than the listing's and are not checked`,
    );
    for (const o of done.others) log(`  ${o.ref}: ${o.row.split('\t').slice(1, 3).join(' ')} is listed under ${o.listed.join(' | ')}`);
    out.push(done);
  }
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  requireSources('lxx:rechoose', process.argv.slice(2));
  runRechoose(process.argv.slice(2), { log: console.log }).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
