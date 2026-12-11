// The Ezekiel listing's misses (story mw-u2w5klk.745, a fold of .666 .667 .671 .672). .667: an adjective reading of a lemma TBESG gives no part of speech (ὅρος, 'boundary') for a form whose
// ending carries an iota subscript before its ν (ὁρᾷν, Eze.41:6#24): no accusative ends so, and ὁράω V-PAN does. .671: Swete's misprint of a known name (Ἰσραὴγ for Ἰσραήλ, Eze.37:19#21) is
// that name's, in every case of its gender, not a name of its own. .666 and .672 were fixed on main (.746's hidden lemma that is no second lemma; the comparative's feminine genitive plural) and are pinned.
import { describe, expect, it } from 'vitest';
import { completeReadings } from '../../scripts/lxx/complete';
import { checkChoices, parseModelLines } from '../../scripts/lxx/choose';
import { deriveBook, train, type DeriveInput, type DerivedWord, type PendingWord, type WordCandidate } from '../../scripts/lxx/derive';
import { parse, trainParser } from '../../scripts/lxx/parser';
import { readTagnt } from '../../scripts/lxx/tagnt';
import { readTbesg } from '../../scripts/lxx/tbesg';

const nfc = (s: string): string => s.normalize('NFC');
const tagntRow = (ref: string, form: string, strong: string, morph: string, lemma: string): string => `${ref}=NKO\t${form} (x)\tgloss\t${strong}=${morph}\t${lemma}=gloss\tNA28+`;

describe('an accusative never ends in an iota subscript: ὁρᾷν is not ὅρος A-ASF (mw-u2w5klk.667, Eze.41:6#24)', () => {
  const tagnt = readTagnt([
    tagntRow('Mat.1.1#1', 'ἐλευθέραν', 'G1658', 'A-ASF', 'ἐλεύθερος'),
    tagntRow('Mat.1.2#1', 'ἐλευθέρα', 'G1658', 'A-NSF', 'ἐλεύθερος'),
    tagntRow('Mat.1.3#1', 'ἀγαπᾶν', 'G0025', 'V-PAN', 'ἀγαπάω'),
    tagntRow('Mat.1.4#1', 'ἀγαπῶ', 'G0025', 'V-PAI-1S', 'ἀγαπάω'),
    tagntRow('Mat.1.5#1', 'τιμᾶν', 'G5091', 'V-PAN', 'τιμάω'),
    tagntRow('Mat.1.6#1', 'τιμῶ', 'G5091', 'V-PAI-1S', 'τιμάω'),
  ]);
  const tbesg = [
    'G1658\tG1658 =\tG1658\tἐλεύθερος\teleutheros\tG:A\tfree\t <b>ἐλεύθερος</b>',
    'G0025\tG0025 =\tG0025\tἀγαπάω\tagapaō\tG:V\tlove\t <b>ἀγαπάω</b>',
    'G5091\tG5091 =\tG5091\tτιμάω\ttimaō\tG:V\thonour\t <b>τιμάω</b>',
    'G0100\tG0100 =\tG0100\tὁράω\thoraō\tG:V\tsee\t <b>ὁράω</b>',
    // the added row of LSJ's boundary: no part of speech, so any parsing fits it
    'G9989\tG9989 =\tG9989\tὅρος\thoros\t\tboundary\tlimit, boundary',
  ].join('\n');
  const parser = trainParser(tagnt, readTbesg(tbesg));
  // the listing of a word the way lxx:pending prints it: the parser's readings, completed, the hidden ones left out
  const listed = (form: string): string[] => {
    const word: PendingWord = { ref: 'Eze.41:6#24', candidates: parse(nfc(form), parser).map((c) => ({ ...c })), notes: [] };
    const out = completeReadings([word], () => nfc(form), undefined, parser, { capital: () => false })[0];
    return out.candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
  };

  it('lists ὁρᾷν (an iota subscript before the ν) as the infinitive of ὁράω, without the accusative of a lemma with no part of speech', () => {
    expect(listed('ὁρᾷν')).toContain(nfc('ὁράω V-PAN'));
    expect(listed('ὁρᾷν')).not.toContain(nfc('ὅρος A-ASF'));
  });

  it('still lists ὁρᾶν (no subscript) with the accusative', () => {
    expect(listed('ὁρᾶν')).toContain(nfc('ὅρος A-ASF'));
  });
});

describe("Swete's misprint of a known name is that name's (mw-u2w5klk.671, Eze.37:19#21 Ἰσραὴγ)", () => {
  const rows = [
    tagntRow('Mat.2.6#9', 'Ἰσραήλ', 'G2474', 'N-GSM-P', 'Ἰσραήλ'),
    tagntRow('Mat.2.20#9', 'Ἰσραήλ', 'G2474', 'N-ASM-P', 'Ἰσραήλ'),
    tagntRow('Luk.1.16#9', 'Ἰσραήλ', 'G2474', 'N-NSM-P', 'Ἰσραήλ'),
    tagntRow('Mat.1.1#1', 'καὶ', 'G2532', 'CONJ', 'καί'),
  ];
  const words = ['καὶ', 'ὁ', 'οἶκος', 'Ἰσραὴγ', 'Σελλά'];
  const input: DeriveInput = {
    versification: `1\tEze.37:19`,
    words: words.map((w, i) => `${i + 1}\t${w}`).join('\n'),
    tagnt: [rows.join('\n')],
    tbesg: [
      'G2474\tG2474 =\tG2474\tἸσραήλ\tIsrael\tN:N-M-P\tIsrael\t <b>Ἰσραήλ</b>, ὁ, indecl. (Heb. יִשְׂרָאֵל), <BR /> <b>Israel</b>',
      'G2532\tG2532 =\tG2532\tκαί\tkai\tG:CONJ\tand\t <b>καί</b>',
    ].join('\n'),
  };
  const got = deriveBook(input, 'eze', undefined, train(input));
  const outOf = (n: number): DerivedWord | PendingWord => [...got.derived, ...got.pending].find((w) => w.ref === `Eze.37:19#${n}`)!;
  const has = (w: DerivedWord | PendingWord, lemma: string, morph: string): boolean => w.candidates.some((c) => c.lemma === nfc(lemma) && c.morph === morph);

  it('lists Ἰσραήλ in every case of its gender for Ἰσραὴγ, and not the form as a lemma of its own', () => {
    const w = outOf(4);
    for (const morph of ['N-NSM', 'N-GSM', 'N-DSM', 'N-ASM', 'N-VSM']) expect(has(w, 'Ἰσραήλ', morph), morph).toBe(true);
    expect(w.candidates.some((c) => c.lemma === nfc('Ἰσραήγ'))).toBe(false);
  });

  it('leaves a name that is no misprint of a known one as its own lemma (Σελλά)', () => {
    expect(outOf(5).candidates.every((c) => c.lemma === nfc('Σελλά'))).toBe(true);
  });
});

describe('what already passes on main (mw-u2w5klk.666, .672)', () => {
  const cand = (lemma: string, morph: string, hidden?: true): WordCandidate => ({ lemma: nfc(lemma), morph, support: 1, share: 1, ...(hidden ? { hidden } : {}) });

  it('.666: a line naming no lemma takes the shown θύρωμα, not the hidden θυρώματα Morpheus gives (Eze.41:22#42)', () => {
    const w: PendingWord = { ref: 'Eze.41:22#42', candidates: [cand('θύρωμα', 'N-NPN'), cand('θυρώματα', 'N-NPN', true)], notes: [] };
    const checked = checkChoices([w], parseModelLines('Eze.41:22#42 N-NPN ?').lines);
    expect(checked.offences).toEqual([]);
    expect(checked.rows[0].lemma).toBe(nfc('θύρωμα'));
  });
});
