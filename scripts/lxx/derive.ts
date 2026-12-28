// scripts/lxx/derive.ts — npm run lxx:derive -- --book <code> [--hide <book>] [--word <ref>]
// The Septuagint derivation (docs/lxx-derivation.md): a lemma and a parsing for each word of a book of Swete's Greek, in layers. Layer 1: the word's
// form as STEPBible's TAGNT has it anywhere in the New Testament, taken when TAGNT gives it one analysis or one with at least 95% of 20 or more words.
// Layer 2, for a form the New Testament lacks: the paradigm parser (parser.ts), then Swete's other spellings, then analogy; taken when it leaves one
// candidate or one with 90% of the support. Then the agreement check (agreement.ts): a settled answer whose ending two cases or genders share is demoted,
// a name the New Testament has written here in lower case goes to the model, settled words that break agreement go to the model, and a word left with
// exactly one candidate that agrees with its settled neighbours takes it (layer 2a). Every other word is pending, with its candidates, for the model's
// choice (layer 3, to come). `--all` runs every book of the file, one line each.
// It writes data/lxx/derived/<book>.tsv (the words settled) and data/lxx/pending/<book>.tsv (the rest), both git-ignored. They are Lampas's own
// data (MIT, data/lxx/LICENSE): a word is named by its reference in the pinned Swete file and no column holds Swete's Greek. A second run writes
// the same bytes. `--hide jhn` leaves John's rows out of the form index and the parser's training, for a known-answer run. `--word Gen.1:20#13`
// prints one word's candidates, their support and what produced each, and writes nothing. `--all` runs every book and prints one line a book.
// The second method (morpheus.ts, 'Morpheus' in docs/lxx-derivation.md): from the command line, when Docker and the Morpheus image are there, the forms with no
// candidate and the guesses in data/lxx/choices are run through Morpheus, its analyses (mapped to TAGNT's codes) are kept in data/lxx/morpheus/m<MAPPING_VERSION>/<book>.tsv, and
// a word with no candidate takes them as candidates (support 'morpheus'); with the cache absent nothing changes. `--no-morpheus` leaves the step off.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readChoiceDir } from './choices';
import { completeReadings, unattested } from './complete';
import { NOTE_MORPHEUS, dockerEngine, ensureCache, morpheusKey, type MorpheusCache, type MorpheusEngine, type MorpheusForm, type MorpheusState } from './morpheus';
import { RAW_DIR, STEP, SWETE, SWETE_VERSIFICATION, SWETE_WORDS, TAGNT_FILES, fetchPinned, readPinned, type Fetcher } from './sources';
import { AGREEMENT_LAYER, checkAgreement, type AgreementStats } from './agreement';
import { bareOf, bookOf, hasAccent, hasLower, hasTwoAccents, keyOf, spellings, sweteTokens, type EditorSign, type SweteWord } from './swete';
import { analysesOf, formIndex, readTagnt, settle, type Analysis, type FormIndex } from './tagnt';
import { byAnalogy, dictionaryRows, formNameCandidates, formNameLemma, iasNameForm, indeclinableNames, isCapital, isThinLone, letterNameLemma, misprintedNameForm, nameBesideMorpheus, nameCandidates, parse, settleParsed, trainParser, type Candidate, type NameIndex, type Parser } from './parser';
import { TBESG_FILE, lemmaCount, readTbesg, readTbesgNames } from './tbesg';

export const OUT_DIR = join('data', 'lxx');

/** The spelling fallbacks' notes, in words without Greek letters (no column but the lemma and the candidates holds Greek). */
const SPELLING_NOTE: Readonly<Record<string, string>> = {
  'augment added to a pluperfect': 'spelling: augment added to a pluperfect',
  'ερ written αρ': 'spelling: er written ar',
  'ν written before a velar': 'spelling: nu written before a velar',
  'ει read as ι': 'spelling: i written ei',
  'ι read as ει': 'spelling: ei written i',
  'movable ν added': 'spelling: movable nu added',
  'movable ν dropped': 'spelling: movable nu dropped',
};
/** Swete's own shapes among the spellings (swete.ts spellings, story mw-u2w5klk.746): the ones Morpheus's cache is asked about too, as it may know the word the other spelling is. */
const OWN_SPELLINGS: ReadonlySet<string> = new Set(['augment added to a pluperfect', 'ερ written αρ', 'ν written before a velar']);
const OWN_SPELLING_NOTES: ReadonlySet<string> = new Set([...OWN_SPELLINGS].map((why) => SPELLING_NOTE[why]));
export const NOTE_OWN_SPELLING = "Swete's own spelling of a form the New Testament lacks: for the model";
export const NOTE_UNACCENTED = 'unaccented: matched without accents';
export const NOTE_CAPITALS = 'capitals';
export const NOTE_BRACKETS = 'brackets: letters Swete supplied';
export const NOTE_SEVERAL = 'several analyses: for the model';
export const NOTE_NOT_IN_NT = 'not in the New Testament: for the parser';
export const NOTE_ANALOGY = 'analogy: a sibling form in the New Testament';
export const NOTE_CANDIDATES = 'several candidates: for the model';
export const NOTE_THIN = 'one candidate on thin support: for the agreement check or the model';
export const NOTE_BESIDE = "analogy's readings beside it: for the model";
export const NOTE_MORPHEUS_OVER = "one candidate on thin support, set aside: Morpheus knows the form as a perfect: for the agreement check or the model";
export const NOTE_MORPHEUS_BESIDE = "one candidate on thin support, and Morpheus's readings beside it: for the model";
export const NOTE_NO_CANDIDATE = 'no candidate: for the model to guess';
export const NOTE_FORM_NAME = 'a name no lexicon has: its form read as its own lemma, every case of every gender: for the agreement check or the model';
export const NOTE_INDECLINABLE = 'an indeclinable name: every case of its gender: for the agreement check or the model';
export const NOTE_CAPITAL_NAME = 'a capital mid-clause: a name beside the common word its letters spell: for the agreement check or the model';

/** A candidate of layer 1 (an analysis TAGNT gives the form) or of layer 2 (the parser's, with what produced it). */
/** `stemSupport`: an ending rule's candidate only, and `analogy`: analogy's only, and `beside`: the readings of analogy and of Morpheus offered beside a thin lone candidate (parser.ts Candidate), and `replaces`: Morpheus's perfect readings that took a thin lone candidate's place (weighMorpheus; the address rule's guard counts such a word as settled, agreement.ts settledHere), kept in memory for the agreement check (isThinLone, ownReadings), never written to the files; and `hidden`: a made-up or wrong lemma (complete.ts madeUp) the listing does not print, still a candidate for a choice an earlier session wrote (story mw-u2w5klk.449). */
export type WordCandidate = Analysis & { via?: string[]; source?: 'morpheus' | 'name' | 'form'; stemSupport?: number; analogy?: true; beside?: true; replaces?: true; hidden?: true };

/** What a candidate's support column says: the New Testament's count, or the name of what gave it where it has no count (`morpheus`, the second method; `name`, an indeclinable name's other cases; `form`, a name no lexicon has, read as its own lemma). */
export const supportOf = (c: WordCandidate): string => c.source ?? String(c.support);

/** 1 the New Testament's form, 2 the parser, '2a' the agreement check, 3 the model's choice (choices.ts joins it to the pending words; derive.ts never makes one) */
export type Layer = 1 | 2 | typeof AGREEMENT_LAYER | 3;

export interface DerivedWord {
  ref: string;
  lemma: string;
  morph: string;
  layer: Layer;
  confidence: number;
  candidates: WordCandidate[];
  notes: string[];
}

export interface PendingWord {
  ref: string;
  candidates: WordCandidate[];
  notes: string[];
}

/** The parser's candidates for each form, by its bare letters: a form met twice is parsed once. */
type ParseCache = Map<string, Candidate[]>;

/** The parser's candidates for a form, from the cache when the form's letters were parsed before. */
function parsedOnce(form: string, parser: Parser, cache: ParseCache): Candidate[] {
  const k = bareOf(form);
  let cs = cache.get(k);
  if (!cs) cache.set(k, (cs = parse(form, parser)));
  return cs;
}

/**
 * One word through layers 1 and 2. Layer 1 looks the form up as TAGNT has it (without accents when Swete gives it none) and settles it by the
 * 95%-of-20 rule. A form the New Testament lacks goes to the parser; when the parser finds nothing, Swete's other spellings are tried in turn (an
 * alternative the New Testament has is a layer-1 answer, otherwise it is parsed), and last analogy. Layer 2 settles by the 90% rule.
 */
export function deriveWord(
  word: Pick<SweteWord, 'ref' | 'form' | 'display'>,
  index: FormIndex,
  parser: Parser,
  cache: ParseCache = new Map(),
  morpheus?: MorpheusCache,
): DerivedWord | PendingWord {
  const found = layersOneAndTwo(word, index, parser, cache, morpheus);
  // A form read through one of Swete's own shapes (OWN_SPELLINGS) is offered, never settled: an ending two parsings share (ἐνκατέλιπόν, 1S or 3P; ἐνκλοίωσαι, an infinitive or a
  // middle imperative) is the model's to choose, and the layers' dominance rules read the other spelling's counts, not this word's (story mw-u2w5klk.746)
  const own = 'layer' in found && found.notes.some((n) => OWN_SPELLING_NOTES.has(n));
  const out: DerivedWord | PendingWord = own ? { ref: found.ref, candidates: found.candidates, notes: [...found.notes, NOTE_OWN_SPELLING] } : found;
  const owed = nameCandidates(word.form, out.candidates, parser.names);
  if (owed.length === 0) return out;
  // An indeclinable name has one form for every case: what the New Testament or the parser settled it on is one case of several, so it waits for the agreement check or the model
  const via = ['an indeclinable name: every case of its gender (TAGNT shows one spelling in several cases, or TBESG says indecl.)'];
  const more = owed.map((c) => ({ ...c, support: 0, share: 0, via, source: 'name' as const }));
  return { ref: word.ref, candidates: [...out.candidates, ...more], notes: [...out.notes.filter((n) => n !== NOTE_NO_CANDIDATE), NOTE_INDECLINABLE] };
}

function layersOneAndTwo(
  word: Pick<SweteWord, 'ref' | 'form' | 'display'>,
  index: FormIndex,
  parser: Parser,
  cache: ParseCache,
  morpheus: MorpheusCache | undefined,
): DerivedWord | PendingWord {
  const notes: string[] = [];
  const parsed = (form: string): Candidate[] => parsedOnce(form, parser, cache);
  let counts = index.byKey.get(keyOf(word.form));
  if (!counts && !hasAccent(word.form)) {
    counts = index.byBare.get(bareOf(word.form));
    if (counts) notes.push(NOTE_UNACCENTED);
  }
  if (!hasLower(word.form) && word.form.length > 1) notes.push(NOTE_CAPITALS);
  if (/[[\]]/.test(word.display)) notes.push(NOTE_BRACKETS);
  let fromParser: Candidate[] = [];
  if (!counts) {
    fromParser = parsed(word.form);
    if (fromParser.length === 0) {
      for (const [why, alt] of spellings(word.form)) {
        counts = index.byBare.get(bareOf(alt));
        if (!counts) fromParser = parsed(alt);
        if (counts || fromParser.length) {
          notes.push(SPELLING_NOTE[why]);
          break;
        }
      }
    }
  }
  if (counts) {
    const candidates = analysesOf(counts);
    const settled = settle(candidates);
    if (!settled) return { ref: word.ref, candidates, notes: [...notes, NOTE_SEVERAL] };
    return { ref: word.ref, lemma: settled.analysis.lemma, morph: settled.analysis.morph, layer: 1, confidence: settled.confidence, candidates, notes };
  }
  notes.push(NOTE_NOT_IN_NT);
  if (fromParser.length === 0) {
    fromParser = byAnalogy(word.form, parser);
    if (fromParser.length) notes.push(NOTE_ANALOGY);
  }
  // one ending rule's candidate on thin support (story mw-u2w5klk.28): not settled, but left for the agreement check or the model. Analogy's readings are offered beside it
  // (story mw-u2w5klk.31, `beside`) for the model only: the agreement check and the address rule do not read them (agreement.ts ownReadings), since they blur a pending
  // imperative the address rule reads and let agreement settle ἄφρονος as A-NSF. Analogy's own lone candidate has them already.
  if (isThinLone(fromParser)) {
    const beside = fromParser[0].analogy ? [] : analogyBeside(word.form, fromParser, parser);
    // Morpheus is asked about such a form too (withMorpheus, story mw-u2w5klk.32); its answer is weighed with the rule's (weighMorpheus)
    const weighed = weighMorpheus([...fromParser, ...beside], morpheus?.get(morpheusKey(word.form)));
    if (weighed) return { ref: word.ref, candidates: weighed.candidates, notes: [...notes, weighed.note, ...(beside.length && weighed.kept ? [NOTE_BESIDE] : [])] };
    return { ref: word.ref, candidates: [...fromParser, ...beside], notes: [...notes, NOTE_THIN, ...(beside.length ? [NOTE_BESIDE] : [])] };
  }
  const settled = settleParsed(fromParser);
  if (!settled) {
    let given = fromParser.length === 0 ? morpheusCandidates(word.form, morpheus) : [];
    // Morpheus is asked the form as Swete prints it (a capital kept, Ἐνκαταλέλοιπεν, Eze.9:9#29: it knows nothing of it) and may know the same word's other spelling from another place in the book
    // (ἐγκαταλέλοιπεν), so each of Swete's other spellings is looked up in the cache, as the form is, when the form's own gave nothing (story mw-u2w5klk.746)
    if (fromParser.length === 0 && given.length === 0) {
      for (const [why, alt] of spellings(word.form).filter(([w]) => OWN_SPELLINGS.has(w))) {
        const own = morpheusCandidates(alt, morpheus);
        given = own.length ? own : morpheusCandidates(keyOf(alt), morpheus);
        if (given.length) {
          notes.push(SPELLING_NOTE[why]);
          break;
        }
      }
    }
    if (given.length) return { ref: word.ref, candidates: given, notes: [...notes, NOTE_MORPHEUS] };
    return { ref: word.ref, candidates: fromParser, notes: [...notes, fromParser.length ? NOTE_CANDIDATES : NOTE_NO_CANDIDATE] };
  }
  return { ref: word.ref, lemma: settled.analysis.lemma, morph: settled.analysis.morph, layer: 2, confidence: settled.confidence, candidates: fromParser, notes };
}

/** Analogy's readings of a form that the rules' candidates do not already hold, marked `beside` (parser.ts Candidate). */
function analogyBeside(form: string, rules: readonly Candidate[], parser: Parser): Candidate[] {
  const held = new Set(rules.map((c) => `${c.lemma}|${c.morph}`));
  return byAnalogy(form, parser)
    .filter((c) => !held.has(`${c.lemma}|${c.morph}`))
    .map((c) => ({ ...c, beside: true as const }));
}

/** Morpheus's analyses of a form, as candidates with no count: a second method's, for the model to choose among. */
function morpheusCandidates(form: string, morpheus: MorpheusCache | undefined): WordCandidate[] {
  const known = morpheus?.get(morpheusKey(form));
  return (known?.analyses ?? []).map((m) => ({ lemma: m.lemma, morph: m.code, support: 0, share: 0, via: ['Morpheus: the second method, a build tool'], source: 'morpheus' as const }));
}

/**
 * A form whose only candidate is the rules' (or analogy's) on thin support, weighed with Morpheus's readings of it (story mw-u2w5klk.32). `rules` are the word's candidates
 * (its one thin candidate, and analogy's readings beside it when it has them). A thin lone candidate is right 79 to 93% of the time; a lexicon's analysis of the form itself is not a
 * guess at a stem, so Morpheus's answer is not left out:
 * - Morpheus does not know the form, has no reading the mapping covers, or reads what the rule reads (the same lemma by its letters, accents off, a name and a common word of the same letters not the same, and the same parsing): the word is
 *   as it was (undefined), the thin lone candidate for the agreement check or the model;
 * - Morpheus has mapped readings, every one a perfect (TAGNT's R and 2R), none shares the rule's lemma or its parsing, and it left no reading out (`unmapped` is 0): it knows the form
 *   whole as a tense the ending rules do not make (they are learned from stems and endings, and a perfect's reduplication and its own endings are not theirs), and the rule's candidate
 *   is not one of its readings (ἐξῆρται: ἐξαίρω V-RPI-3S, where the rule read ἐξαρτάω V-IAI-3S). The rule's candidate (and analogy's readings beside it) is set aside
 *   (NOTE_MORPHEUS_OVER) and Morpheus's readings are the candidates, as for a word with none: for the agreement check or the model. Only perfects: of the 351 words on which Morpheus
 *   knew the form whole and shared nothing with the rule, 20 were perfects, and those read right (ὦπταί as ὁράω, not ὀπτάω); the rest were mostly a spelling Morpheus reads as another
 *   word (Swete's δουλίαν as the adjective δούλιος for the noun δουλεία, λατρίαν, αἰγῶν as αἴξ), which made five settled words wrong;
 * - otherwise (Morpheus left a reading out, which may be the right one, or shares the lemma or the parsing, as when it writes a lemma another way, γίγνομαι for γίνομαι) its
 *   readings are put beside the rule's candidate (NOTE_MORPHEUS_BESIDE), marked `beside` as analogy's are (parser.ts Candidate): for the model only, so the word stays a thin lone
 *   one for the agreement check and the address rule, which may still settle it on the rule's candidate as before.
 * It settles nothing itself: a word with Morpheus's readings is pending. `kept`: the word's own candidates are kept (the second case).
 */
export function weighMorpheus(rules: readonly WordCandidate[], known: MorpheusForm | undefined): { candidates: WordCandidate[]; note: string; kept: boolean } | undefined {
  if (!known || known.analyses.length === 0) return undefined;
  const own = rules.filter((c) => !c.beside);
  // a name and a common word of the same letters are two lemmas (story mw-u2w5klk.520): Morpheus's common word is not the name's reading, and his name is the common word's (complete.ts, as for story mw-u2w5klk.485)
  const sameLemma = (a: string, b: string): boolean => bareOf(a) === bareOf(b) && (isCapital(a) === isCapital(b) || isCapital(a));
  const same = (m: { lemma: string; code: string }, c: WordCandidate): boolean => sameLemma(m.lemma, c.lemma) && m.code === c.morph;
  if (known.analyses.some((m) => own.some((c) => same(m, c)))) return undefined;
  const kin = known.analyses.some((m) => own.some((c) => sameLemma(m.lemma, c.lemma) || m.code === c.morph));
  const more: WordCandidate[] = known.analyses.map((m) => ({ lemma: m.lemma, morph: m.code, support: 0, share: 0, via: ['Morpheus: the second method, a build tool'], source: 'morpheus' as const }));
  if (known.unmapped === 0 && !kin && known.analyses.every((m) => /^V-2?R/.test(m.code))) {
    return { candidates: more.map((c) => ({ ...c, replaces: true as const })), note: NOTE_MORPHEUS_OVER, kept: false };
  }
  const beside = more.map((c) => ({ ...c, beside: true as const }));
  // an analogy candidate is a guess at a stem, Morpheus's a lexicon's analysis of the form itself: Morpheus's readings are listed first (δύνησθε: δύναμαι V-PNS-2P before the
  // aorist V-2ADS-2P by analogy, Jos 24:19; story mw-u2w5klk.371). They stay `beside`, the guess the word's own reading, so isThinLone and the agreement check read what they read before.
  // An ending rule's candidate keeps its place first.
  if (own.some((c) => c.analogy)) return { candidates: [...beside, ...rules], note: NOTE_MORPHEUS_BESIDE, kept: true };
  return { candidates: [...rules, ...beside], note: NOTE_MORPHEUS_BESIDE, kept: true };
}

export const isDerived = (w: DerivedWord | PendingWord): w is DerivedWord => 'layer' in w;

export interface DeriveInput {
  /** 00-Swete_versification.csv */
  versification: string;
  /** 01-Swete_word_with_punctuations.csv */
  words: string;
  /** the two TAGNT files */
  tagnt: readonly string[];
  /** the TBESG file */
  tbesg: string;
}

export interface BookResult {
  book: string;
  words: SweteWord[];
  signs: EditorSign[];
  /** the words settled after the agreement check: what derived/<book>.tsv holds */
  derived: DerivedWord[];
  /** the words still waiting after the check: what pending/<book>.tsv holds */
  pending: PendingWord[];
  /** what layers 1 and 2 alone made of the words, before the check */
  beforeCheck: { derived: DerivedWord[]; pending: PendingWord[] };
  agreement: AgreementStats;
  /** the parser as trained for this run (a hidden book left out), for a second look at a word */
  parser: Parser;
  /** how many words took Morpheus's analyses as candidates; set only when a cache was given */
  morpheusWords?: number;
}

/** The form index and the parser, trained once for a run (a hidden book left out of both), and what Swete's own print says of its forms. */
export interface Trained {
  index: FormIndex;
  parser: Parser;
  /** every form the whole file writes in lower case somewhere, as keyOf writes it (lowerCaseForms): a capital on any other form is a name's, not a sentence's */
  lowerCase: ReadonlySet<string>;
  /** every form the whole file writes with a capital that opens no clause somewhere, as keyOf writes it (capitalForms): a lower-case word of such a spelling is a name Swete printed so this once (story mw-u2w5klk.932) */
  capital: ReadonlySet<string>;
}

export function train(input: DeriveInput, hide?: string): Trained {
  const rows = dictionaryRows(readTagnt(input.tagnt, hide));
  return { index: formIndex(rows), parser: trainParser(rows, readTbesg(input.tbesg), indeclinableNames(rows, readTbesgNames(input.tbesg))), lowerCase: lowerCaseForms(input), capital: capitalForms(input) };
}

/** The forms Swete writes in lower case anywhere in the file (all 60 books), as keyOf writes them, for the capital rule (withCapitalNames). */
export function lowerCaseForms(input: Pick<DeriveInput, 'versification' | 'words'>): Set<string> {
  const out = new Set<string>();
  for (const w of sweteTokens(input.versification, input.words).words) if (!isCapital(w.form)) out.add(keyOf(w.form));
  return out;
}

/** The forms Swete writes with a capital that does not open a clause anywhere in the file (all 60 books), as keyOf writes them: a name's capital, for the lower-case word that spells one (story mw-u2w5klk.932). */
export function capitalForms(input: Pick<DeriveInput, 'versification' | 'words'>): Set<string> {
  const out = new Set<string>();
  const { words } = sweteTokens(input.versification, input.words);
  words.forEach((w, i) => {
    if (isCapital(w.form) && !opensClause(words, i)) out.add(keyOf(w.form));
  });
  return out;
}

const split = (outs: ReadonlyArray<DerivedWord | PendingWord>): { derived: DerivedWord[]; pending: PendingWord[] } => ({
  derived: outs.filter(isDerived),
  pending: outs.filter((w): w is PendingWord => !isDerived(w)),
});

/** A mark that ends a sentence or a clause in Swete's print: a full stop, a colon, the high point, the Greek question mark. */
const ENDS_CLAUSE = /[.:;\u00B7\u0387\u037E][\])]*$/;

/**
 * Whether word `i` opens a verse or a clause: the first of its verse, or after a word whose print ends in a full stop, a colon, the high point or the question
 * mark. Swete capitalises such a word whatever it is, so a capital there says nothing of a name; the first word of what someone says, which follows no mark, is not seen.
 */
export function opensClause(words: ReadonlyArray<Pick<SweteWord, 'verse' | 'display'>>, i: number): boolean {
  const before = words[i - 1];
  return !before || before.verse !== words[i].verse || ENDS_CLAUSE.test(before.display.normalize('NFC').trim());
}

/**
 * Whether word `i` is a whole clause of its own: it opens a verse or a clause (opensClause) and its own print ends one (a full stop, a colon, the high point). Swete
 * capitalises the first word of a clause whatever it is, but a word that is all of its sentence is not a Greek clause's opening: in Lamentations it is a letter name of the
 * acrostic (`Βήθ. Κλαίουσα ἔκλαυσεν`, Lam 1:2; 62 of Lamentations' words, 49 of them with an ending a Hebrew name has) and elsewhere a name set apart (story mw-u2w5klk.20).
 */
export function isWholeClause(words: ReadonlyArray<Pick<SweteWord, 'verse' | 'display'>>, i: number): boolean {
  return opensClause(words, i) && ENDS_CLAUSE.test(words[i].display.normalize('NFC').trim());
}

/**
 * A word still without a candidate that is written with a capital, does not open a verse or a clause (unless it is all of its clause: isWholeClause) and ends as a Hebrew name does (formNameLemma) takes its form as
 * its lemma, in every case of every gender, support `form`, and is pending with the note NOTE_FORM_NAME: a reading from the form alone, no lexicon's, for the agreement
 * check or the model. Every other word is as layers 1 and 2 left it.
 */
function withFormNames(words: readonly SweteWord[], outs: ReadonlyArray<DerivedWord | PendingWord>, names: NameIndex): Array<DerivedWord | PendingWord> {
  return outs.map((out, i) => {
    if (isDerived(out) || out.candidates.length > 0 || (opensClause(words, i) && !isWholeClause(words, i))) return out;
    const lemma = formNameLemma(words[i].form) ?? (isWholeClause(words, i) ? letterNameLemma(words[i].form) : undefined);
    if (!lemma) return out;
    // Swete's misprint of a known name (Ἰσραὴγ for Ἰσραήλ) is that name's, in every case of its gender, and no name of its own (story mw-u2w5klk.671)
    const misprint = misprintedNameForm(words[i].form, names);
    const printed = misprint ? nameCandidates(misprint, [], names) : [];
    if (printed.length > 0) {
      const via = [`Swete's misprint of ${misprint}: its last letter γ for λ`];
      return { ref: out.ref, candidates: printed.map((c) => ({ ...c, support: 0, share: 0, via, source: 'name' as const })), notes: [...out.notes.filter((n) => n !== NOTE_NO_CANDIDATE), NOTE_INDECLINABLE] };
    }
    const via = ['a name no lexicon has: the form itself as the lemma (an ending a Hebrew name has, no reading of the New Testament or of TBESG)'];
    const candidates = formNameCandidates(lemma).map((c) => ({ ...c, support: 0, share: 0, via, source: 'form' as const }));
    return { ref: out.ref, candidates, notes: [...out.notes.filter((n) => n !== NOTE_NO_CANDIDATE), NOTE_FORM_NAME] };
  });
}

/**
 * Names that a stem rule or the New Testament's own word settles on a common word or on another name, in a form no capital rule reaches (story mw-u2w5klk.349.249, a finding of .349.245): Ἀδά read as ᾍδης ('αδ-α as αδ-ησ'),
 * Βάλλας and Βάλλαν as βάλλω, Λείας as λεῖος, Ἀγχείς as ἄγχω and Ἀνά as the preposition ἀνά; the form, with its grave an acute, and the lemma it is a name's under (Βάλλα, Λεία). A form here, written with a capital that
 * opens no clause, which the layers settled, is offered as that name in every case of every gender beside what they settled, and left pending: the choices name it, as they do for the same names where the layers left them
 * pending (Gen.35:21#15, Gen.29:16#10). A form is listed only when Swete writes it with a capital where it is a name, in every place it stands in Swete's text with no mark before it (the sweep of that story).
 */
export const MISREAD_NAMES: ReadonlyMap<string, string> = new Map(
  [['Ἀδά', 'Ἀδά'], ['Βάλλας', 'Βάλλα'], ['Βάλλαν', 'Βάλλα'], ['Λείας', 'Λεία'], ['Ἀγχείς', 'Ἀγχείς'], ['Ἀνά', 'Ἀνά']].map(([form, lemma]) => [form.normalize('NFC'), lemma.normalize('NFC')]),
);
const VIA_MISREAD_NAME = 'a name Swete writes with a capital mid-clause that the layers read as another word: its own lemma, beside theirs';
/** A form in NFC with its grave an acute, as a name's lemma is written (Ἀδὰ is Ἀδά). */
const acuteForm = (form: string): string => form.normalize('NFD').replaceAll('\u0300', '\u0301').normalize('NFC');

/**
 * Hebrew names Swete writes with a capital that the layers (or a listing of every case) settle under the lower-case lemma of a common noun spelled with the same letters (story mw-u2w5klk.974, a fold of .973, .974 and
 * .764): Λιβάνου as λίβανος (frankincense), Σίκιμα as σίκιμα (a portion), the town Δαβείρ as the temple's inner room, Μαγδώλου as μάγδωλος. The common lemma, and the lemma of the name it is written with a capital as. A word of
 * one of these lemmas, written with a capital that opens no clause, ships under the name (withCommonNames): the lemma is changed, the parsing kept, and a settled word stays settled. A word in lower case keeps its
 * lemma (λίβανον the incense, αἰλάμ the porch, the one lower-case σίκιμα the portion), as does one that opens a clause (Swete capitalises it whatever it is: Sol.4:8 is given a choices row) and one in KEPT_COMMON_NOUNS.
 * The sweep of that story: every capital noun of the 39 books with a lower-case lemma; the names here are the ones it found that the Hebrew has as names, the rest are named in its closing comment.
 */
export const COMMON_LEMMA_NAMES: ReadonlyMap<string, string> = new Map(
  [
    ['λίβανος', 'Λίβανος'], // Lebanon
    ['σίκιμα', 'Σίκιμα'], // Shechem
    ['δαβείρ', 'Δαβείρ'], // the town Debir
    ['ιαμίν', 'Ἰαμίν'], // Jamin, a man
    ['αιλάμ', 'Αἰλάμ'], // a place by Ezion-geber (2Ch.8:17)
    ['αριήλ', 'Ἀριήλ'], // Ariel, a man
    ['ζέμα', 'Ζέμα'], // Zemah, a man (1Ch.7:35)
    ['βαίθ', 'Βαίθ'], // Beth (2Sa.21:12)
    ['φασέκ', 'Φασέκ'], // Pasach / Phaseah, Neh.3:6
    ['οὐρά', 'Οὐρά'], // Ezr.2:18
    ['μάγδωλος', 'Μάγδωλος'], // Migdol
    ['μαελέθ', 'Μαελέθ'], // Mahalath, Gen.28:9
    ['βαΐον', 'Βαΐον'], // Bohan, Jos.15:6
    ['κασία', 'Κασία'], // Keziah, Job's daughter
    ['μαζουρώθ', 'Μαζουρώθ'], // Mazuroth, the stars of Job 38:32 (the one lower-case μαζουρὼθ, 2Ki.23:5, stays: 'the twelve signs')
    // story mw-u2w5klk.989, the books after the 39 among them; the lemma from the form where no lexicon is named
    ['καρίς', 'Καρίς'], // Caria (1Ma.15:23, τὴν Καρίδα: the accusative of -ίς, -ίδος), not the shrimp
    ['σχεδία', 'Σχεδία'], // Schedia, the town by Alexandria (Strabo 17.1.16; 3Ma.4:11), not a raft
    ['γαζαρηνός', 'Γαζαρηνός'], // the people of Gazara (1Ma.15:28, 15:35)
    ['πεντάπολις', 'Πεντάπολις'], // the five cities of the plain (Wis.10:6)
  ].map(([common, name]) => [common.normalize('NFC'), name.normalize('NFC')]),
);

/** A word of the table's lemmas that a capital mid-clause does not make a name, by its ref, with the reason: the Hebrew has the incense there, though Swete prints a capital. */
export const KEPT_COMMON_NOUNS: ReadonlyMap<string, string> = new Map([
  ['Sol.4:6#22', 'the hill of frankincense, beside the mountain of myrrh: the incense in the Hebrew'],
  ['Sol.4:14#11', 'trees of frankincense, among the spices: the incense in the Hebrew'],
]);
const VIA_COMMON_NAME = 'a capital mid-clause: the name Swete writes, not the common noun with the same letters (its lemma changed, its parsing kept)';

/**
 * A word written with a capital that opens no clause (the caller sees to that), settled or pending on the lemma of a common noun of COMMON_LEMMA_NAMES, is given the lemma of the name, the
 * parsing kept (a settled word stays settled; a pending word's reading of that lemma becomes the name's, and a name of the same letters the word already has with the same parsing, a lexicon's or the form's own spelling, is the reading it becomes: it is not a second one). It runs
 * once the readings are complete, which adds the name of the form beside the common word (Αἱλάμ, Jos.10:33#3, is that name's, not this table's Αἰλάμ; Μαγδώλος, Exo.14:2#13, the form's). A word in KEPT_COMMON_NOUNS is as it was.
 */
function withCommonNames<T extends DerivedWord | PendingWord>(out: T): T {
  if (KEPT_COMMON_NOUNS.has(out.ref)) return out;
  const nameOf = (lemma: string): string | undefined => COMMON_LEMMA_NAMES.get(lemma.normalize('NFC'));
  if (!out.candidates.some((c) => nameOf(c.lemma)) && !(isDerived(out) && nameOf(out.lemma))) return out;
  const key = (c: { lemma: string; morph: string }): string => `${c.lemma.normalize('NFC')}|${c.morph}`;
  const letters = (c: { lemma: string; morph: string }): string => `${bareOf(c.lemma)}|${c.morph}`;
  const renamed = out.candidates.map((c) => {
    const name = nameOf(c.lemma);
    return name ? { ...c, lemma: name, via: [VIA_COMMON_NAME, ...(c.via ?? [])] } : c;
  });
  // a name of the same letters and parsing that the word already has (a lexicon's, the form's own spelling, a name the listing offered beside) is the reading the common word's becomes: the renamed one is not a second
  const named = new Set(out.candidates.filter((c) => isCapital(c.lemma)).map(letters));
  const seen = new Set<string>();
  const candidates = renamed.filter((c, i) => {
    if (c !== out.candidates[i] && named.has(letters(c))) return false;
    if (seen.has(key(c))) return false;
    seen.add(key(c));
    return true;
  });
  const name = isDerived(out) ? nameOf(out.lemma) : undefined;
  return { ...out, candidates, ...(name ? { lemma: name } : {}) };
}

/**
 * Names under another word's lemma that no table of lemmas may reach (story mw-u2w5klk.987, a fold of .983 and .984): Ἀμνών, a man, as ἀμνός (a lamb) N-GPM, and Ἀραί, a man's father, as ἀρά (a curse)
 * N-NPF, whose letters differ from the noun's by an ending; and Ἔδναν, Raguel's wife, as ἔδνα (a bride's gifts), a lemma COMMON_LEMMA_NAMES would take out of every pending word's candidates. By the form (its grave an
 * acute): the other word's lemma it was read under, the name's lemma and parsing, and `atOpening` when the form is no form of that word, so a capital that opens a clause is the name's too (ἀμνός has ἀμνῶν with a
 * circumflex, never Ἀμνών: 1Ch.3:14#1 opens its clause; ἀραί is the plural of ἀρά, so there only a capital mid-clause says a name). Asaph the singer, under the king Ἀσά, and Kir-heres's Ἅδας, under ᾍδης
 * (Jer.31:31, the Hebrew's Heres: a transliteration no lexicon has, so the form is the lemma and its choices row stays unsure; it is N-GSF, one place name with the genitive Κεὶρ before it, story mw-u2w5klk.992), are two such (story mw-u2w5klk.989). A settled word takes the name; a pending one
 * with no reading of the name's lemma is offered it beside its own, for its row of data/lxx/choices to name.
 */
export const NAME_FORMS: ReadonlyMap<string, { common: string; lemma: string; morph: string; atOpening: boolean }> = new Map(
  ([['Ἀμνών', 'ἀμνός', 'Ἀμνών', 'N-NSM', true], ['Ἀραί', 'ἀρά', 'Ἀραί', 'N-GSM', false], ['Ἔδναν', 'ἔδνα', 'Ἔδνα', 'N-ASF', false], ['Ἀσάφ', 'Ἀσά', 'Ἀσάφ', 'N-ASM', false], ['Ἅδας', 'ᾍδης', 'Ἅδας', 'N-GSF', false]] as const).map(
    ([form, common, lemma, morph, atOpening]) => [form.normalize('NFC'), { common: common.normalize('NFC'), lemma: lemma.normalize('NFC'), morph, atOpening }],
  ),
);
const VIA_NAME_FORMS = 'a capital whose form is a name, not the common noun it looks like: the name Swete writes';

/** A word of NAME_FORMS is offered the name, its reading first and the other word's kept among its candidates; a settled word is the name. `form`: the word as Swete prints it; `mid`: its capital opens no clause. */
function withNameForms<T extends DerivedWord | PendingWord>(out: T, form: string, mid: boolean): T {
  if (!isCapital(form)) return out;
  const name = NAME_FORMS.get(acuteForm(form));
  if (!name || !(mid || name.atOpening)) return out;
  const { common, lemma, morph } = name;
  const has = (other: string): boolean => out.candidates.some((c) => c.lemma.normalize('NFC') === other);
  if (isDerived(out) ? out.lemma.normalize('NFC') !== common : !has(common) || has(lemma)) return out;
  const reading: WordCandidate = { lemma, morph, support: 0, share: 0, via: [VIA_NAME_FORMS], source: 'form' };
  const candidates = [reading, ...out.candidates];
  return isDerived(out) ? { ...out, lemma, morph, candidates } : { ...out, candidates };
}

const VIA_CAPITAL_LEXICON = 'a capital mid-clause: a lexicon has a name spelled so, the parser reading the form in it';
const VIA_CAPITAL_FORM = 'a capital mid-clause: the form itself as the lemma (Swete never writes it in lower case; an ending a Hebrew name has)';

/**
 * A word only Morpheus reads, given the name its capital and its shape owe it (parser.ts nameBesideMorpheus; the part of withCapitalNames that reads such a word, apart so a test can give it one). `opens`: the word opens a
 * clause, whose capital says nothing of a name in -ς (a participle or an adjective as often: Προκαθίσας, 4Ma.5:1), but a name in -ίας whose every Morpheus reading is an adjective of a lemma with a capital (Σαμαῖος, Morpheus's gentilic
 * for Σαμαίας, 1Ch.26:4#5 υἱοί Σαμαίας) is no participle's. `lowerCase`: Swete writes the form in lower case elsewhere. A reading of a name in -ίας or -ίαν that Morpheus also gives is the rules' own (a word the rules read at all
 * has Morpheus's readings left out, weighMorpheus, when it shares one): it is given the source 'form' in Morpheus's place, so it is no reading only the cache offers and a chosen row may name it (story mw-u2w5klk.890:
 * Ἀμασίας N-NSM, Amo.7:10#3). The word as it was when no name is owed it.
 */
export function capitalNamesBesideMorpheus(out: PendingWord, form: string, opens: boolean, lowerCase: boolean): PendingWord {
  const ias = iasNameForm(form) && out.candidates.every((c) => isCapital(c.lemma) && c.morph.startsWith('A-'));
  if (opens && /[ςσ]$/u.test(bareOf(form)) && !ias) return out;
  if (lowerCase) return out;
  const owedName = nameBesideMorpheus(form, out.candidates);
  // the rules' readings of the form, whatever Morpheus's own nouns are: the ones among them Morpheus also gives are the rules'
  const shape = iasNameForm(form) && /ι(ασ|αν)$/.test(bareOf(form)) ? new Set(nameBesideMorpheus(form, out.candidates.filter((c) => !c.morph.startsWith('N-'))).map((c) => `${bareOf(c.lemma)}|${isCapital(c.lemma)}|${c.morph}`)) : new Set<string>();
  const agrees = (c: WordCandidate): boolean => shape.has(`${bareOf(c.lemma)}|${isCapital(c.lemma)}|${c.morph}`);
  if (owedName.length === 0 && !out.candidates.some(agrees)) return out;
  const via = [VIA_CAPITAL_FORM];
  const own = out.candidates.map((c) => (agrees(c) ? { ...c, via, source: 'form' as const } : c));
  return { ref: out.ref, candidates: [...own, ...owedName.map((c) => ({ ...c, support: 0, share: 0, via, source: 'form' as const, beside: true as const }))], notes: [...out.notes, NOTE_CAPITAL_NAME] };
}

/**
 * The capital rule (story mw-u2w5klk.25). Layers 1 and 2 read a form's letters with its capital lowered, so a name spelled as a common word settles as that word: Σηών
 * as σής, Ἀμμών as ἄμμος, Γάζης as the treasury of Acts 8:27. A word written with a capital that does not open a verse or a clause (opensClause, or all of its clause:
 * isWholeClause), which the layers settled on a lemma in lower case or left pending with only such candidates of their own, is not left so when either of two things
 * says the capital is a name's: (1) **a lexicon has a name spelled so**: the parser, run on the form whether the New Testament has it or not, reaches a lemma written
 * with a capital in TBESG or TAGNT (Γάζα for Γάζης, Σύρος for Σύρων), or such a lemma is already among the word's candidates; (2) **Swete's own print**: the file never
 * writes the form in lower case anywhere (trained.lowerCase; Ἰδοὺ, Μὴ, Ἐγὼ open what someone says and are written ἰδού, μή, ἐγώ elsewhere), the word carries one accent
 * (Κέχρικά σε carries an enclitic's), and its ending is one a Hebrew name has (formNameLemma, the rule of 'Names no lexicon has'), so the form is its own lemma in every
 * case of every gender (support `form`). The word is pending with the common candidates kept and the name's added, the note NOTE_CAPITAL_NAME, for the agreement check or
 * the model. A word that opens a verse or a clause is left as it was: Swete capitalises it whatever it is. A word settled on a name, pending with a name among its
 * candidates (an indeclinable name, a name from its form alone) or with no candidate is not touched; one with Morpheus's alone is given the name its shape gives beside them (nameBesideMorpheus, story mw-u2w5klk.418).
 */
function withCapitalNames(words: readonly SweteWord[], outs: ReadonlyArray<DerivedWord | PendingWord>, trained: Trained, parsed: (form: string) => Candidate[]): Array<DerivedWord | PendingWord> {
  return outs.map((out, i) => {
    const word = words[i];
    if (!isCapital(word.form)) return out;
    const opens = opensClause(words, i) && !isWholeClause(words, i);
    // a word only Morpheus reads (Χεβρών as a Greek noun in two cases, Γάλγαλα in the feminine nominative and vocative, Ἰαβείς as the aorist of ἰάπτω) is also owed the name its shape gives (parser.ts nameBesideMorpheus), beside;
    // one that opens a verse or a clause too (story mw-u2w5klk.616: Σάρα, Gen.16:1#1, read as σάρον alone), when Swete never writes the form in lower case: a capital there says nothing, the print does;
    // but not in -ς, where a verse's first word is a participle or an adjective as often as a name (Προκαθίσας, 4Ma.5:1; Εὔνους, 4Ma.4:3)
    if (!isDerived(out) && out.candidates.length > 0 && out.candidates.every((c) => c.source === 'morpheus')) return capitalNamesBesideMorpheus(out, word.form, opens, trained.lowerCase.has(keyOf(word.form)));
    if (opens) return out;
    // a Hebrew name the layers settled on another word (story mw-u2w5klk.349.249): the name is added beside what they settled, and the word is pending for the model
    const misread = MISREAD_NAMES.get(acuteForm(word.form));
    if (misread && isDerived(out)) {
      const owned = new Set(out.candidates.map((c) => `${c.lemma}|${c.morph}`));
      const more = formNameCandidates(misread)
        .filter((c) => !owned.has(`${c.lemma}|${c.morph}`))
        .map((c) => ({ ...c, support: 0, share: 0, via: [VIA_MISREAD_NAME], source: 'form' as const }));
      return { ref: out.ref, candidates: [...out.candidates, ...more], notes: [...out.notes, NOTE_CAPITAL_NAME] };
    }
    if (isDerived(out) ? isCapital(out.lemma) : out.candidates.some((c) => isCapital(c.lemma))) return out;
    if (!out.candidates.some((c) => !c.source)) return out;
    const owned = new Set(out.candidates.map((c) => `${c.lemma}|${c.morph}`));
    const own = out.candidates.filter((c) => isCapital(c.lemma));
    const named = own.length ? [] : parsed(word.form).filter((c) => isCapital(c.lemma) && !owned.has(`${c.lemma}|${c.morph}`));
    let more: WordCandidate[];
    if (own.length || named.length) {
      more = named.map((c) => ({ ...c, via: [VIA_CAPITAL_LEXICON, ...c.via] }));
    } else {
      // a letter name of the acrostic that is all of its clause (Ἥ, Φή) is a name by that, the common word it spells (ἥ, φή) being written in lower case elsewhere
      const letter = isWholeClause(words, i) ? letterNameLemma(word.form) : undefined;
      if (!letter && (trained.lowerCase.has(keyOf(word.form)) || hasTwoAccents(word.form))) return out;
      const lemma = letter ?? formNameLemma(word.form);
      if (!lemma) return out;
      more = formNameCandidates(lemma).map((c) => ({ ...c, support: 0, share: 0, via: [VIA_CAPITAL_FORM], source: 'form' as const }));
    }
    return { ref: out.ref, candidates: [...out.candidates, ...more], notes: [...out.notes, NOTE_CAPITAL_NAME] };
  });
}

/**
 * A capital word's reading that Morpheus gives and a host with no cache offers too is the rules' own, and carries the source and the reasons the rules give it (story mw-u2w5klk.934; as
 * capitalNamesBesideMorpheus does for a name in -ίας): lxx:rechoose counts a guess row naming a reading only Morpheus's cache offers as cache-only and leaves it, though a host with no cache offers
 * it as well (Γάλγαλα N-NSF, Amo.5:5#19). `without` is the book's pending words as that host derives them. It is done once the readings are complete, not where Morpheus's readings are given: the
 * rules that widen a word's readings (complete.ts) read a Morpheus reading by its source. A reading that host does not offer, a common word's, a word that opens a clause, stays Morpheus's.
 */
export function rulesOwnReadings(pending: readonly PendingWord[], formOf: (ref: string) => string, without: readonly PendingWord[]): PendingWord[] {
  const bare = new Map(without.map((w) => [w.ref, w]));
  const key = (c: { lemma: string; morph: string }): string => `${c.lemma.normalize('NFC')}|${c.morph}`;
  return pending.map((w) => {
    if (!isCapital(formOf(w.ref)) || !w.candidates.some((c) => c.source === 'morpheus')) return w;
    const offered = new Map((bare.get(w.ref)?.candidates ?? []).filter((c) => c.source !== 'morpheus').map((c) => [key(c), c]));
    if (!w.candidates.some((c) => c.source === 'morpheus' && offered.has(key(c)))) return w;
    return { ...w, candidates: w.candidates.map((c) => { const own = c.source === 'morpheus' ? offered.get(key(c)) : undefined; if (!own) return c; const rest: WordCandidate = { ...c, via: own.via }; delete rest.source; return own.source ? { ...rest, source: own.source } : rest; }) };
  });
}

/** One book's words through layers 1 and 2, then the agreement check. `tokens` are the book's, when the caller has read them already. */
export function deriveBook(
  input: DeriveInput,
  book: string,
  hide?: string,
  trained: Trained = train(input, hide),
  tokens?: { words: SweteWord[]; signs: EditorSign[] },
  morpheus?: MorpheusCache,
): BookResult {
  const { words, signs } = tokens ?? sweteTokens(input.versification, input.words, book);
  if (words.length === 0) throw new Error(`no book '${book}' in Swete's file`);
  const { index, parser } = trained;
  const cache: ParseCache = new Map();
  const parsed = (form: string): Candidate[] => parsedOnce(form, parser, cache);
  const layers = withCapitalNames(words, withFormNames(words, words.map((word) => deriveWord(word, index, parser, cache, morpheus)), parser.names), trained, parsed);
  const checked = checkAgreement(words, layers, { names: index.names, parse: parsed, governs: parser.governs, genders: (lemma) => [...(parser.ntPos.get(lemma) ?? [])].filter((k) => k.startsWith('N:')).map((k) => k.slice(2)) });
  // readings a rule can add to a word still waiting (complete.ts): after the check, so no word's answer changes
  const formOfRef = new Map(words.map((w) => [w.ref, w.form]));
  // the names (a capital that opens no clause: a letter name that is a clause of its own is not read) and the parser's candidates for the spellings the Septuagint prefers (complete.ts, 'shapeReadings', 'fromTheForm')
  const capitalRefs = new Set(words.filter((w, i) => isCapital(w.form) && !opensClause(words, i)).map((w) => w.ref));
  // and the capitals that do open one: a word with no candidate there is still a name when its ending is only a Hebrew name's (Ἰωναθάν after a high point, story mw-u2w5klk.448)
  // a word that is all of its clause is a letter name or a name set apart (isWholeClause), not the opening of one: the listing reads no Greek name in it (story mw-u2w5klk.484)
  const openingRefs = new Set(words.filter((w, i) => isCapital(w.form) && opensClause(words, i) && !isWholeClause(words, i)).map((w) => w.ref));
  const completed = completeReadings(checked.outs, (ref) => formOfRef.get(ref) ?? '', morpheus, parser, { capital: (ref) => capitalRefs.has(ref), opening: (ref) => openingRefs.has(ref), lowerCase: (form) => trained.lowerCase.has(keyOf(form)), capitalForm: (form) => trained.capital.has(keyOf(form)), parsed, known: (form) => { const counts = index.byKey.get(keyOf(form)); return counts ? analysesOf(counts) : []; } });
  // a Hebrew name Swete writes with a capital that opens no clause, under the lemma of a common noun with the same letters, is given the name's lemma once the readings are complete: complete.ts adds the name of the form beside a word with no capital candidate (story mw-u2w5klk.974)
  // and a word whose form is a name's, not the other word's it was read as (NAME_FORMS, story mw-u2w5klk.987)
  const settled = split(completed.map((w) => withNameForms(capitalRefs.has(w.ref) ? withCommonNames(w) : w, formOfRef.get(w.ref) ?? '', capitalRefs.has(w.ref))));
  // a capital word's reading that Morpheus gives and a host with no cache offers too is the rules' own (story mw-u2w5klk.934); the word as such a host derives it tells which
  const capitalWithCache = morpheus && settled.pending.some((w) => isCapital(formOfRef.get(w.ref) ?? '') && w.candidates.some((c) => c.source === 'morpheus'));
  const pending = capitalWithCache ? rulesOwnReadings(settled.pending, (ref) => formOfRef.get(ref) ?? '', deriveBook(input, book, hide, trained, { words, signs }, undefined).pending) : settled.pending;
  return { book: book.toLowerCase(), words, signs, ...settled, pending, beforeCheck: split(layers), agreement: checked.stats, parser, ...(morpheus ? { morpheusWords: layers.filter((w) => w.notes.some((n) => n === NOTE_MORPHEUS || n === NOTE_MORPHEUS_OVER || n === NOTE_MORPHEUS_BESIDE)).length } : {}) };
}

/** 'ἀρχή/N-NSF/8 | ἀρχή/N-DSF/5': a lemma may hold spaces and commas ('ὅς, ἥ') but never '/' or '|'. */
const candidatesOf = (cs: readonly WordCandidate[]): string => cs.map((c) => `${c.lemma}/${c.morph}/${supportOf(c)}`).join(' | ');

export const DERIVED_HEADER = ['ref', 'lemma', 'parsing', 'layer', 'confidence', 'candidates', 'notes'];
export const PENDING_HEADER = ['ref', 'candidates', 'notes'];

/** The two files' text: tab-separated, a header row, one row a word in the text's order, a newline at the end. */
export function tsvOf(result: BookResult): { derived: string; pending: string } {
  const table = (header: string[], rows: string[][]): string => [header, ...rows].map((r) => r.join('\t')).join('\n') + '\n';
  return {
    derived: table(
      DERIVED_HEADER,
      result.derived.map((w) => [w.ref, w.lemma, w.morph, String(w.layer), w.confidence.toFixed(2), candidatesOf(w.candidates), w.notes.join('; ')]),
    ),
    pending: table(
      PENDING_HEADER,
      result.pending.map((w) => [w.ref, candidatesOf(w.candidates), w.notes.join('; ')]),
    ),
  };
}

/** Writes <outDir>/derived/<book>.tsv and <outDir>/pending/<book>.tsv; returns their paths. */
export function writeBook(outDir: string, result: BookResult): { derived: string; pending: string } {
  const text = tsvOf(result);
  const paths = { derived: join(outDir, 'derived', `${result.book}.tsv`), pending: join(outDir, 'pending', `${result.book}.tsv`) };
  for (const kind of ['derived', 'pending'] as const) {
    mkdirSync(join(outDir, kind), { recursive: true });
    writeFileSync(paths[kind], text[kind]);
  }
  return paths;
}

const perThousand = (k: number, n: number): string => ((1000 * k) / n).toFixed(1);

/** `--all`'s columns, one line a book, tab-separated. */
export const ALL_HEADER = ['book', 'words', 'layer 1', 'layer 2', 'layer 2a', 'pending', 'pending before the check', 'demoted', 'breaks per 1,000'];

/** One book's line of `--all`. */
export function bookLine(result: BookResult): string {
  const inLayer = (layer: Layer): number => result.derived.filter((w) => w.layer === layer).length;
  const n = result.words.length;
  const a = result.agreement;
  return [result.book, n, inLayer(1), inLayer(2), inLayer(AGREEMENT_LAYER), result.pending.length, a.pendingBefore, a.demoted, perThousand(a.breaks, n)].join('\t');
}

/** What the run prints: the counts a reader checks against docs/lxx-derivation.md. */
export function summary(result: BookResult): string[] {
  const n = result.words.length;
  const pct = (a: number): string => `${((100 * a) / n).toFixed(1)}%`;
  const notes = new Map<string, number>();
  for (const w of [...result.derived, ...result.pending]) {
    for (const note of w.notes) notes.set(note.split(':')[0], (notes.get(note.split(':')[0]) ?? 0) + 1);
  }
  const inLayer = (layer: Layer): number => result.derived.filter((w) => w.layer === layer).length;
  const none = result.pending.filter((w) => w.candidates.length === 0).length;
  const { parser, agreement: a } = result;
  return [
    `${result.book}: ${n} words; ${result.signs.length} editor's signs left out`,
    `parser: ${parser.triples} distinct (form, lemma, parsing) triples, ${parser.rules.size} ending rules; ${lemmaCount(parser.lexicon)} TBESG lemmas`,
    `layer 1 (TAGNT form): ${inLayer(1)} (${pct(inLayer(1))})`,
    `layer 2 (parser): ${inLayer(2)} (${pct(inLayer(2))})`,
    `settled by agreement (layer 2a): ${a.settled} (${pct(a.settled)})`,
    `demoted by the shared-ending rule: ${a.demoted}, of which settled again by agreement: ${a.demotedSettled}`,
    `a name in the New Testament, lower case here: ${a.names}`,
    `agreement breaks: ${a.breaks} in ${a.brokenWords} words, ${perThousand(a.breaks, n)} breaks per 1,000 words`,
    `pending before the agreement check: ${a.pendingBefore}; after it: ${result.pending.length}`,
    `pending: ${result.pending.length} (${pct(result.pending.length)}), of which no candidate: ${none}`,
    ...(result.morpheusWords === undefined ? [] : [`Morpheus gave ${result.morpheusWords} words candidates`]),
    ...[...notes].sort(([a], [b]) => (a < b ? -1 : 1)).map(([note, k]) => `note '${note}': ${k}`),
  ];
}

/** One word as `--word` prints it: its token, what the layers made of it, and each candidate with its support and what produced it. */
export function wordReport(result: BookResult, ref: string): string[] {
  const word = result.words.find((w) => w.ref === ref);
  if (!word) throw new Error(`no word ${ref} in Swete's ${result.book}`);
  const out = [...result.derived, ...result.pending].find((w) => w.ref === ref)!;
  const lines = [`${ref} ${word.display}`];
  lines.push(isDerived(out) ? `layer ${out.layer}: ${out.lemma} ${out.morph}, confidence ${out.confidence.toFixed(2)}` : 'pending');
  if (out.notes.length) lines.push(`notes: ${out.notes.join('; ')}`);
  if (out.candidates.length === 0) lines.push('no candidate');
  for (const c of out.candidates) {
    lines.push(c.source ? `  ${c.lemma} ${c.morph}: support ${c.source}` : `  ${c.lemma} ${c.morph}: support ${c.support} (${(100 * c.share).toFixed(1)}%)`);
    for (const why of c.via ?? ["layer 1: the New Testament's form"]) lines.push(`    ${why}`);
  }
  return lines;
}

export interface DeriveArgs {
  /** a book's code, or 'all' with `all` */
  book: string;
  /** every book of the file, one line each */
  all?: boolean;
  hide?: string;
  /** one word's reference, 'Gen.1:20#13': print its candidates, write nothing */
  word?: string;
  /** leave the second method off */
  noMorpheus?: boolean;
}

const USAGE = 'usage: npm run lxx:derive -- --book <code> | --all [--hide <book>] [--word <ref>] [--no-morpheus]';

export function parseArgs(argv: readonly string[]): DeriveArgs {
  const value = (flag: string): string | undefined => {
    const at = argv.indexOf(flag);
    const v = at >= 0 ? argv[at + 1] : undefined;
    return v && !v.startsWith('--') ? v : undefined;
  };
  const word = value('--word');
  if (argv.includes('--word') && !word) throw new Error(USAGE);
  if (argv.includes('--all')) {
    if (word || argv.includes('--book')) throw new Error(USAGE);
    return { book: 'all', all: true, hide: value('--hide'), noMorpheus: argv.includes('--no-morpheus') };
  }
  const book = value('--book') ?? (word ? bookOf(word).toLowerCase() : undefined);
  if (!book) throw new Error(USAGE);
  return { book, hide: value('--hide'), word, noMorpheus: argv.includes('--no-morpheus') };
}

export interface RunOptions {
  rawDir?: string;
  outDir?: string;
  log?: (line: string) => void;
  fetcher?: Fetcher;
  /** the sources' text, when a test gives them; otherwise the pinned files under rawDir, fetched if absent */
  input?: DeriveInput;
  /** the second method: Morpheus as the run reaches it (the command line gives dockerEngine()); none leaves the step off, and nothing about it is said */
  morpheus?: MorpheusEngine;
  /** where the choices files are, for the guesses Morpheus is asked about; default <outDir>/choices */
  choicesDir?: string;
}

/** Swete's tokens of every book of the file, by Swete's book code ('Gen'), in the file's order. */
export function splitBooks(input: Pick<DeriveInput, 'versification' | 'words'>): Map<string, { words: SweteWord[]; signs: EditorSign[] }> {
  const { words, signs } = sweteTokens(input.versification, input.words);
  const books = new Map<string, { words: SweteWord[]; signs: EditorSign[] }>();
  const bookIn = (code: string): { words: SweteWord[]; signs: EditorSign[] } => {
    let b = books.get(code);
    if (!b) books.set(code, (b = { words: [], signs: [] }));
    return b;
  };
  for (const w of words) bookIn(bookOf(w.verse)).words.push(w);
  for (const s of signs) bookIn(bookOf(s.verse)).signs.push(s);
  return books;
}

/** The second method as one run uses it: the engine, where the choices files are, and whether it has said it was skipped. */
export interface MorpheusStep extends MorpheusState {
  engine: MorpheusEngine;
  choicesDir: string;
}

/**
 * A book with Morpheus's analyses: its forms with no candidate, its forms with one candidate on thin support, its pending words the New Testament does not show, and its guessed words (the choices files' `guess` marks) are asked of Morpheus unless the cache
 * under <outDir>/morpheus has them, and the book is derived again with the cache. A step that is skipped, or a cache with nothing in it, leaves `result` as it was.
 */
export function withMorpheus(result: BookResult, again: (cache: MorpheusCache) => BookResult, outDir: string, step: MorpheusStep | undefined, log: (line: string) => void): BookResult {
  if (!step) return result;
  const formOf = new Map(result.words.map((w) => [w.ref, w.form]));
  // a word given a name from its form alone is asked of Morpheus too: a reading from a lexicon outranks it
  const noCandidate = result.pending.filter((w) => w.candidates.every((c) => c.source === 'form')).map((w) => w.ref);
  const guessed = [...readChoiceDir(step.choicesDir, `${result.book}-`).choices.values()].filter((c) => c.mark === 'guess').map((c) => c.ref);
  // a form whose one candidate is thin (isThinLone) is asked too, as the first pass left it, before the agreement check (which may settle it)
  const thin = result.beforeCheck.pending.filter((w) => isThinLone(w.candidates)).map((w) => w.ref);
  // and so is a pending word the New Testament does not show (complete.ts): its candidates are the rules' guess at a stem, and Morpheus's readings of the form go beside them
  const unshown = result.pending.filter(unattested).map((w) => w.ref);
  const forms = [...noCandidate, ...thin, ...guessed, ...unshown].flatMap((ref) => (formOf.has(ref) ? [morpheusKey(formOf.get(ref)!)] : []));
  const cache = ensureCache(step.engine, join(outDir, 'morpheus'), result.book, forms, log, step);
  return cache.size === 0 ? result : again(cache);
}

/** Every book of the file in its order, trained once: each book's files written, and one line a book (ALL_HEADER). */
export function deriveAll(input: DeriveInput, outDir: string, log: (line: string) => void, hide?: string, step?: MorpheusStep): BookResult[] {
  const trained = train(input, hide);
  const books = splitBooks(input);
  log(ALL_HEADER.join('\t'));
  const results: BookResult[] = [];
  for (const [code, tokens] of books) {
    if (tokens.words.length === 0) continue;
    const first = deriveBook(input, code, hide, trained, tokens);
    const result = withMorpheus(first, (cache) => deriveBook(input, code, hide, trained, tokens, cache), outDir, step, log);
    writeBook(outDir, result);
    log(bookLine(result));
    results.push(result);
  }
  return results;
}

/** The pinned sources as a run reads them: fetched into rawDir unless they are there already (nothing else touches the network). */
export async function loadInput(rawDir: string = RAW_DIR, fetcher?: Fetcher, log: (line: string) => void = () => {}): Promise<DeriveInput> {
  for (const src of [SWETE, STEP]) await fetchPinned(rawDir, src, fetcher, log);
  return {
    versification: readPinned(rawDir, SWETE, SWETE_VERSIFICATION),
    words: readPinned(rawDir, SWETE, SWETE_WORDS),
    tagnt: TAGNT_FILES.map((f) => readPinned(rawDir, STEP, f)),
    tbesg: readPinned(rawDir, STEP, TBESG_FILE),
  };
}

export async function runDerive(argv: readonly string[], options: RunOptions = {}): Promise<BookResult> {
  const { rawDir = RAW_DIR, outDir = OUT_DIR, log = () => {}, fetcher } = options;
  const args = parseArgs(argv);
  const input = options.input ?? (await loadInput(rawDir, fetcher, log));
  const step: MorpheusStep | undefined = options.morpheus && !args.noMorpheus ? { engine: options.morpheus, choicesDir: options.choicesDir ?? join(outDir, 'choices'), said: false } : undefined;
  if (args.all) {
    if (args.hide) log(`hidden from the form index and the parser: ${args.hide}`);
    const results = deriveAll(input, outDir, log, args.hide, step);
    const last = results.at(-1);
    if (!last) throw new Error("no book in Swete's file");
    log(`wrote ${results.length} books under ${outDir}`);
    return last;
  }
  const trained = train(input, args.hide);
  const first = deriveBook(input, args.book, args.hide, trained);
  const result = withMorpheus(first, (cache) => deriveBook(input, args.book, args.hide, trained, undefined, cache), outDir, step, log);
  if (args.hide) log(`hidden from the form index and the parser: ${args.hide}`);
  if (args.word) {
    for (const line of wordReport(result, args.word)) log(line);
    return result;
  }
  const paths = writeBook(outDir, result);
  for (const line of summary(result)) log(line);
  log(`wrote ${paths.derived} and ${paths.pending}`);
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  runDerive(process.argv.slice(2), { log: console.log, morpheus: dockerEngine() }).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
