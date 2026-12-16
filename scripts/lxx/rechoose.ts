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
// (TAGNT's own lemma, the form's spelling, another word). It is counted always, as 'unchecked', until the row's note is `NOTE_GUESS_CHECKED`, bare or followed by ': <the listing's lemma and why this one is kept>' (`isCheckedNote`): the person who looked wrote the note, and the row stays a guess.
// A second reading, of agreement (story mw-u2w5klk.855, a fold of .349.70, .349.71 and .481): a shipped choice that disagrees with the word it stands beside, which nothing after the model reads (the ship accepts any
// candidate the listing offered). (1) A noun whose gender is not the gender of the article directly before it, the article in the noun's own case and number (Gen 34:13 τῷ Συχέμ N-DSF, Exo 14:7 τὴν ἵππον N-ASM, 'the cavalry'),
// takes the candidate that has the article's gender and its own case and number, and is listed 'disagrees with its article' where the listing offers none. A noun in another case or number than its article is a phrase
// (τὸ ἑσπέρας), not claimed, as lxx:article-gender does not claim it; nor is an article that is another noun's, repeated before its genitive (τῆς διπλοΐδος τῆς Σαούλ, 1Sa 24:5: the second τῆς is the robe's), and nor is a noun that
// fits one of the genders an ambiguous article form has (τοῦ, τῷ, τοῖς are masculine or neuter, τῶν any: the parsing that reads τοῦ neuter before Ἀβεσσαλώμ is the model's own, not evidence). (2) A reflexive σεαυτοῦ, σαυτοῦ (second person) or ἐμαυτοῦ (first) whose parsing has another person takes the candidate with the lemma's person, else is listed
// 'disagrees with its person'. A row rewritten keeps its mark, confidence and note, but a reading only the Morpheus cache offers is written as a guess row (the rule above: a chosen row for it holds its chapter on a host with no cache).
// Three things are no disagreement (story mw-u2w5klk.898, the 21 rows .855 listed): an article repeated from the word before it, which may be an adjective used as a noun (ἐν τῇ ἐρήμῳ τῇ Σεινά, Num 1:1: the second τῇ is the wilderness's);
// a genitive between an article and the noun the article is of (τῆς Κόρε συναγωγῆς, Exo 38:22: the congregation is feminine, Korah is not); and a row a person read and kept (`READ_KEPT`, each with its reason: an article that is an
// ellipsed noun's, τοῦ Μέλχας 'of [the son] of Milcah'). A row read and kept is counted as read, not listed; where the lemma's gender differs from the article's in the text and no candidate has the article's, the row is a guess row
// with the text's gender (Σιδῶνα N-ASM, the man; βόας N-APF, the cows), which the listing's one gender could not give.
// A word's parsing is that of the settled word, else of the row the choices files hold for it (`parsingsOf`); an article with neither is no article here. A listed row is left as it is, for a person to read.
// No paid API is called; the files are rewritten in place and a second run changes nothing.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { derivedBook, type RunOptions } from './batches';
import { applyChoices, candidateOf, CONFIDENCE_CHOSEN, CONFIDENCE_GUESS, isCheckedNote, isGuess, NOTE_GUESS_MARKED, NOTE_GUESS_OUTSIDE, readChoiceFiles, sameLemma, type Choice, type ChoiceMark } from './choices';
import { articleGenders, cngOf, partOf } from './agreement';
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
  /** the rows rewritten because they disagreed with their article or their person, a candidate agreeing (mw-u2w5klk.855) */
  agreed: AgreementChange[];
  /** the rows that disagree with their article or person where the listing offers no candidate that agrees: left as they are, listed for a person */
  disagrees: Disagreement[];
  /** the rows that disagree and a person has read and kept (`READ_KEPT`): left as they are, counted, not listed (mw-u2w5klk.898) */
  read: Disagreement[];
}

/** What a row disagreed with: the article before its noun, or the person of its reflexive lemma. */
export type DisagreeKind = 'article' | 'person';

/** One row rewritten for agreement. */
export interface AgreementChange {
  ref: string;
  kind: DisagreeKind;
  before: string;
  after: string;
}

/** One row left as it is that disagrees, and no candidate agrees: `text` is the line for a person ('N-GSM ἵππος disagrees with its article T-GSF'). */
export interface Disagreement {
  ref: string;
  kind: DisagreeKind;
  row: string;
  text: string;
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
  /** the parsing of each word of the book by its reference (`parsingsOf`): a noun row is read against the article directly before it. Without it only the reflexives are read. */
  parsings?: ReadonlyMap<string, string>;
  /** the rows a person read and kept, by reference with the reason (`READ_KEPT` unless given): such a row that disagrees is counted as read, not listed */
  read?: ReadonlyMap<string, string>;
}

/**
 * The rows that disagree with their article which a person read and kept (story mw-u2w5klk.898), each with why: the article is not the noun's, or the text's article is at fault, and the row is right as it is.
 * A row here that the check no longer finds disagreeing is named by tests/unit/lxx-rechoose.test.ts: take it out.
 */
export const READ_KEPT: ReadonlyMap<string, string> = new Map([
  ['Gen.24:24#9', "τοῦ Μέλχας, 'of [the son] of Milcah': the article τοῦ is Bethuel's, the son, left out; Milcah is a woman, N-GSF"],
  ['1Sa.9:16#11', "ἐκ τῆς Βενιαμείν, 'from the [land or tribe] of Benjamin': τῆς is the feminine land's or tribe's, left out; the name is a man's, N-GSM"],
  ['Jdg.20:4#18', "Γαβαὰ τῆς Βενιαμείν, 'Gibeah of Benjamin': τῆς is the feminine town's (Γαβαά), the name after it is a man's, N-GSM"],
  ['Psa.131:6#10', "ταῖς δασέσι, 'in the thickets': Swete prints a feminine article before the neuter δάσος; the lemma is the neuter's, N-DPN, and the article is the text's own"],
]);

/** The person each reflexive lemma is of: σεαυτοῦ, 'of yourself', is of the second, ἐμαυτοῦ of the first. ἑαυτοῦ is of any, and not read. */
export const REFLEXIVE_PERSON: ReadonlyMap<string, string> = new Map([
  ['σεαυτοῦ', '2'],
  ['σαυτοῦ', '2'],
  ['ἐμαυτοῦ', '1'],
]);
const PERSONS = ['', 'first', 'second', 'third'];

/** The reference of the word before this one in its verse (`Gen.34:13#7` is `Gen.34:13#6`), or undefined for a verse's first word. */
export const wordBefore = (ref: string): string | undefined => {
  const at = ref.indexOf('#');
  const n = Number(ref.slice(at + 1));
  return n > 1 ? `${ref.slice(0, at)}#${n - 1}` : undefined;
};

/**
 * The parsing of each word of a book by its reference: the settled words' and, for a pending one, the row the choices hold for it (the ship settles the word by that row). A pending word that nobody chose has none.
 */
export function parsingsOf(derived: ReadonlyArray<{ ref: string; morph: string }>, choices: Iterable<Pick<Choice, 'ref' | 'parsing'>>): Map<string, string> {
  const out = new Map<string, string>();
  for (const w of derived) out.set(w.ref, w.morph);
  for (const c of choices) out.set(c.ref, c.parsing);
  return out;
}

/** The reference of the word after this one in its verse (`Gen.34:13#7` is `Gen.34:13#8`); it may not be a word of the verse. */
export const wordAfter = (ref: string): string => {
  const at = ref.indexOf('#');
  return `${ref.slice(0, at)}#${Number(ref.slice(at + 1)) + 1}`;
};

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
  const agreed: AgreementChange[] = [];
  const disagrees: Disagreement[] = [];
  const read: Disagreement[] = [];
  let marked = 0;
  let cacheOnly = 0;
  // agreement first: a guess row whose reading it corrects is then read by the rule below as the row it has become, so a second run changes nothing
  const rows = text.split('\n').map((line) => agreeRow(line, pending, options, agreed, disagrees, read));
  const lines = rows.map((line) => {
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
        if (listed.length > 0 && !isCheckedNote(c[5])) others.push({ ref: c[0], row: line, listed });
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
  return { text: lines.join('\n'), changed, spellings, marked, cacheOnly, others, agreed, disagrees, read };
}

/**
 * One row read against its article or its person (see the file's note): the row itself, or its rewrite pushed to `agreed`, or the row left and pushed to `disagrees` where no candidate agrees.
 * The rewrite is held against the ship: `applyChoices` must settle the word with the candidate's parsing.
 */
function agreeRow(line: string, pending: ReadonlyMap<string, PendingWord>, options: RechoseOptions, agreed: AgreementChange[], disagrees: Disagreement[], read: Disagreement[]): string {
  const c = line.split('\t');
  if (c.length !== 6 || !REF.test(c[0])) return line;
  const word = pending.get(c[0]);
  if (!word) return line;
  const lemma = c[2].normalize('NFC');
  let wanted: (x: WordCandidate) => boolean;
  let rank: (x: WordCandidate) => number = () => 0;
  let kind: DisagreeKind;
  let why: string;
  if (REFLEXIVE_PERSON.has(lemma)) {
    const person = REFLEXIVE_PERSON.get(lemma)!;
    const own = /^F-(\d)(.*)$/.exec(c[1]);
    if (!own || own[1] === person) return line;
    kind = 'person';
    wanted = (x) => x.morph === `F-${person}${own[2]}` && sameLemma(x.lemma, lemma);
    why = `disagrees with its person (the lemma is of the ${PERSONS[Number(person)]})`;
  } else {
    const before = wordBefore(c[0]);
    const article = before ? options.parsings?.get(before) : undefined;
    const [theirs, mine] = [article && partOf(article) === 'T' ? cngOf(article) : undefined, partOf(c[1]) === 'N' ? cngOf(c[1]) : undefined];
    // the article's own case and number: another is a phrase (τὸ ἑσπέρας), not claimed; only the gender is read
    if (!article || !theirs || !mine || theirs.slice(0, 2) !== mine.slice(0, 2) || articleGenders(article).includes(mine[2])) return line;
    // an article that is the noun before it repeated (τῆς διπλοΐδος τῆς Σαούλ): the article is that noun's, and the noun after it has the gender it has
    const head = wordBefore(before!);
    const headParsing = head ? options.parsings?.get(head) : undefined;
    // (the word before may be an adjective used as a noun: ἐν τῇ ἐρήμῳ τῇ Σεινά, Num 1:1)
    if (headParsing && ['N', 'A'].includes(partOf(headParsing)) && cngOf(headParsing) === theirs) return line;
    // a genitive between the article and the noun the article is of (τῆς Κόρε συναγωγῆς): the article is the next noun's
    const after = wordAfter(c[0]);
    const afterParsing = after ? options.parsings?.get(after) : undefined;
    if (mine[0] === 'G' && afterParsing && partOf(afterParsing) === 'N' && cngOf(afterParsing) === theirs) return line;
    const base = lemma ? undefined : candidateOf(word, { parsing: c[1], lemma: '' });
    kind = 'article';
    // the gender the article's parsing says, and then the ones its form may be of
    const genders = [theirs[2], ...articleGenders(article).filter((g) => g !== theirs[2])];
    wanted = (x) => partOf(x.morph) === 'N' && cngOf(x.morph)?.slice(0, 2) === mine.slice(0, 2) && genders.includes(cngOf(x.morph)![2]) && (lemma ? sameLemma(x.lemma, lemma) : !base || x.lemma === base.lemma);
    rank = (x) => genders.indexOf(cngOf(x.morph)![2]);
    why = `disagrees with its article ${article}`;
  }
  // the article's own gender first, then the other genders its form may be of; among those, a candidate the listing has over one it holds beside, over one only Morpheus offers
  const fits = word.candidates.filter(wanted).sort((x, y) => rank(x) - rank(y));
  const best = fits.filter((x) => rank(x) === (fits[0] ? rank(fits[0]) : 0));
  const hit = best.find((x) => !x.beside && x.source !== 'morpheus') ?? best.find((x) => !x.beside) ?? best[0];
  const mark = c[3] as ChoiceMark;
  const [outMark, confidence, note] = hit?.source === 'morpheus' ? (['guess', CONFIDENCE_GUESS.toFixed(2), NOTE_GUESS_OUTSIDE] as const) : ([mark, c[4], c[5]] as const);
  const after = hit ? rowText([c[0], hit.morph, c[2], outMark, confidence, note]) : undefined;
  // the word as the ship would settle it with the rewritten row
  const settles = (): boolean => {
    const got = applyChoices([word], new Map([[c[0], { ref: c[0], parsing: hit!.morph, lemma, mark: outMark as ChoiceMark }]]));
    return got.refused.length === 0 && got.chosen.length === 1 && got.chosen[0].morph === hit!.morph;
  };
  if (after && settles()) {
    agreed.push({ ref: c[0], kind, before: line, after });
    return after;
  }
  const kept = (options.read ?? READ_KEPT).has(c[0]);
  (kept ? read : disagrees).push({ ref: c[0], kind, row: line, text: `${c[1]} ${lemma} ${why}` });
  return line;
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
  /** the rows rewritten for agreeing with their article or person, and the rows left that disagree (mw-u2w5klk.855), and those of them a person read and kept (mw-u2w5klk.898) */
  agreed: AgreementChange[];
  disagrees: Disagreement[];
  read: Disagreement[];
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
    const done: RechoseBook = { book, files: [], changed: [], spellings: 0, marked: 0, cacheOnly: 0, others: [], agreed: [], disagrees: [], read: [] };
    // the articles are read over the whole book: the word before a file's first row is in the file before it
    const texts = new Map(files.map((f) => [f, readFileSync(join(dir, f), 'utf8')]));
    const parsings = parsingsOf(result.derived, readChoiceFiles([...texts].map(([f, text]) => ({ path: join(dir, f), text }))).values());
    for (const f of files) {
      const path = join(dir, f);
      const got = rechooseText(texts.get(f)!, pending, { spellings: args.spellings, parsings });
      done.agreed.push(...got.agreed);
      done.disagrees.push(...got.disagrees);
      done.read.push(...got.read);
      done.marked += got.marked;
      done.cacheOnly += got.cacheOnly;
      done.others.push(...got.others);
      done.spellings += got.spellings.filter((s) => !got.changed.includes(s)).length;
      if (got.changed.length === 0 && got.agreed.length === 0) continue;
      writeFileSync(path, got.text);
      done.files.push(path);
      done.changed.push(...got.changed);
      for (const c of got.changed.filter((x) => x.spelling)) log(`  ${c.ref}: ${c.before.split('\t')[2]} is ${c.after.split('\t')[2]}`);
    }
    // the count after the run, by the same derive: what this run would still rewrite
    let left = 0;
    for (const f of files) left += rechooseText(readFileSync(join(dir, f), 'utf8'), pending, { spellings: args.spellings, parsings }).changed.length;
    log(
      `${book}: ${done.changed.length} guess rows rechosen in ${done.files.length} files (${done.changed.filter((c) => c.spelling).length} under the listing's spelling of the lemma); ` +
        `${done.marked} marked by the model stay; ${done.cacheOnly} name a reading only the Morpheus cache offers and stay; ${done.spellings} name another spelling and stay; ${left} such guess rows left; ${done.others.length} name another lemma than the listing's and are not checked; ` +
        `${done.agreed.length} disagreed with their article or person and are rewritten; ${done.disagrees.length} disagree and are listed for a person; ${done.read.length} disagree and a person has read and kept`,
    );
    for (const a of done.agreed) log(`  ${a.ref}: ${a.before.split('\t').slice(1, 3).join(' ')} is ${a.after.split('\t').slice(1, 3).join(' ')} (its ${a.kind})`);
    for (const d of done.disagrees) log(`  ${d.ref}: ${d.text}`);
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
