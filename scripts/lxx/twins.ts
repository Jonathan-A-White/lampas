// The twin-reading guard of the Septuagint listing (story mw-u2w5klk.540; the common error 'a rule that offers one reading of a pair leaves its twin unoffered', seen in
// .380, .419, .470, .510 and .515): a form often has two readings that only a rule's care keeps together (the accusative and the nominative of a neuter plural, the vocative
// and the nominative of a plural, one case of an indeclinable and the others, an -ον neuter and the -ος lemma TBESG heads it with, a form and its respelling). A rule that offers
// one and not the other leaves the model to guess. Two checks, both pure:
//   missingReadings(listed, wanted): which of the readings a case names are not in a form's listing (tests/unit/lxx-choose.test.ts runs one case per sighting through completeReadings);
//   twinGaps(candidates): the twins a listing's own readings imply and it lacks, for a sweep of pending words (the listing is read as it is: nothing is added); run it on
//   every pending word of every book on a host with data/raw (the Laptop) and each gap is a finding.
import { cngOf, withCng } from './agreement';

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
 * Not here: the -ον neuter under a lemma in -ος (κεφάλαιον, .380): a sigma-stem neuter (ἔλεος, whose accusative ἔλεον is a masculine's) has the same listing, so the listing alone cannot tell; its case is in the test.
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
