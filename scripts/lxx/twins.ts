// The twin-reading guard of the Septuagint listing (story mw-u2w5klk.540; the common error 'a rule that offers one reading of a pair leaves its twin unoffered', seen in
// .380, .419, .470, .510 and .515): a form often has two readings that only a rule's care keeps together (the accusative and the nominative of a neuter plural, the vocative
// and the nominative of a plural, one case of an indeclinable and the others, an -ον neuter and the -ος lemma TBESG heads it with, a form and its respelling). A rule that offers
// one and not the other leaves the model to guess. Two checks, both pure:
//   missingReadings(listed, wanted): which of the readings a case names are not in a form's listing (tests/unit/lxx-choose.test.ts runs one case per sighting through completeReadings);
//   twinGaps(candidates): the twins a listing's own readings imply and it lacks, for a sweep of pending words (the listing is read as it is: nothing is added); run it on
//   every pending word of every book on a host with data/raw (the Laptop) and each gap is a finding: `npm run lxx:twins` runs it (twinSweep, runTwins; story mw-u2w5klk.605).
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { cngOf, withCng } from './agreement';
import type { RunOptions } from './batches';
import { OUT_DIR, deriveBook, loadInput, splitBooks, train, type BookResult } from './derive';
import { RAW_DIR, requireSources } from './sources';
import { readMorpheusCache } from './morpheus';

/** A reading as the listing shows it: a lemma and a TAGNT parsing. */
export interface Reading {
  lemma: string;
  morph: string;
}

const nfc = (s: string): string => s.normalize('NFC');

/** 'lemma morph' in NFC: the one spelling a listing's readings and a case's are compared in. */
export const readingKey = (r: Reading): string => nfc(`${r.lemma} ${r.morph}`);

/** The readings of `wanted` (as 'lemma morph', NFC) that `listed` does not have; empty when every one is offered. */
export function missingReadings(listed: readonly Reading[], wanted: readonly string[]): string[] {
  const have = new Set(listed.map(readingKey));
  return wanted.map(nfc).filter((w) => !have.has(w));
}

/** One twin a listing lacks: the reading it has, the reading its twin should be, and why they go together. */
export interface TwinGap {
  /** the reading the listing has */
  has: string;
  /** the reading it lacks */
  lacks: string;
  why: string;
}

const NOUNISH = /^[NA]-/;

/**
 * The twins a form's listing implies and does not have, read from the listing alone:
 *   a neuter plural reading in one of the nominative, accusative and vocative has the other two (one form for the three);
 *   the same for a neuter singular (the nominative, accusative and vocative of a neuter are one form);
 *   a plural vocative of a masculine or feminine has its nominative (the same form), which the New Testament may never show;
 * Not here: the -ον neuter under a lemma in -ος (κεφάλαιον, .380): a sigma-stem neuter (ἔλεος, whose accusative ἔλεον is a masculine's) has the same listing, so the listing alone cannot tell; its case is in the test, and tests/unit/lxx-choose.test.ts sweeps TBESG for every lemma in -ιος that has a neuter row (G:N-N), each form in -ον listed under it (story mw-u2w5klk.606).
 * A lemma is compared whole, so a name and a common word of the same letters are twins of their own.
 */
export function twinGaps(candidates: ReadonlyArray<Reading>): TwinGap[] {
  const have = new Set(candidates.map(readingKey));
  const gaps: TwinGap[] = [];
  const seen = new Set<string>();
  const need = (from: Reading, lemma: string, morph: string, why: string): void => {
    const lacks = readingKey({ lemma, morph });
    if (have.has(lacks) || seen.has(`${readingKey(from)}>${lacks}`)) return;
    seen.add(`${readingKey(from)}>${lacks}`);
    gaps.push({ has: readingKey(from), lacks, why });
  };
  for (const c of candidates) {
    if (!NOUNISH.test(c.morph)) continue;
    const cng = cngOf(c.morph);
    if (!cng) continue;
    const [kase, number, gender] = cng;
    if (gender === 'N' && 'NAV'.includes(kase)) {
      const shape = number === 'P' ? 'neuter plural' : 'neuter singular';
      for (const other of 'NAV') if (other !== kase) need(c, c.lemma, withCng(c.morph, `${other}${number}N`), `the ${shape}'s nominative, accusative and vocative are one form`);
    }
    if (kase === 'V' && number === 'P' && gender !== 'N') need(c, c.lemma, withCng(c.morph, `N${number}${gender}`), 'the plural vocative is the nominative');
  }
  return gaps;
}

/** A pending word whose listing lacks a twin: its reference, its form as Swete prints it, and the gaps. */
export interface TwinFinding {
  book: string;
  ref: string;
  form: string;
  gaps: TwinGap[];
}

/**
 * twinGaps over the pending words of each book, as the listing prints them (pending.ts: a `hidden` candidate is not a reading the model sees, so it counts for nothing here);
 * only the words that lack a twin, in each book's order.
 */
export function twinSweep(books: ReadonlyArray<{ book: string; words: ReadonlyArray<{ ref: string; form: string }>; pending: BookResult['pending'] }>): TwinFinding[] {
  const found: TwinFinding[] = [];
  for (const { book, words, pending } of books) {
    const forms = new Map(words.map((w) => [w.ref, w.form]));
    for (const word of pending) {
      const gaps = twinGaps(word.candidates.filter((c) => !c.hidden));
      if (gaps.length > 0) found.push({ book, ref: word.ref, form: forms.get(word.ref) ?? '', gaps });
    }
  }
  return found;
}

export const TWINS_HEADER = ['ref', 'form', 'has', 'lacks', 'why'];

/**
 * `npm run lxx:twins`: derives each of the file's 60 books (trained once), and prints a row for each twin a pending word's listing lacks, then one line with the count.
 * Nothing is written. Without a book's Morpheus cache (data/lxx/morpheus) its listing is the one a host without it has, so the sweep is run on the Laptop.
 */
export async function runTwins(options: RunOptions = {}): Promise<TwinFinding[]> {
  const { rawDir = RAW_DIR, outDir = OUT_DIR, log = () => {}, fetcher } = options;
  const input = options.input ?? (await loadInput(rawDir, fetcher, log));
  const trained = train(input);
  const results: BookResult[] = [];
  for (const [code, tokens] of splitBooks(input)) {
    if (tokens.words.length === 0) continue;
    results.push(deriveBook(input, code, undefined, trained, tokens, readMorpheusCache(join(outDir, 'morpheus'), code)));
  }
  const found = twinSweep(results);
  log(TWINS_HEADER.join('\t'));
  for (const f of found) for (const g of f.gaps) log([f.ref, f.form, g.has, g.lacks, g.why].join('\t'));
  const forms = new Set(found.map((f) => f.form)).size;
  log(`${found.length} pending words of ${forms} forms lack a twin, of ${results.reduce((n, r) => n + r.pending.length, 0)} pending words in ${results.length} books`);
  return found;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  requireSources('lxx:twins', process.argv.slice(2));
  runTwins({ log: console.log }).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
