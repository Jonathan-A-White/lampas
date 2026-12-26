// The Septuagint derivation's layer 2, the paradigm parser (scripts/lxx/parser.ts, tbesg.ts, derive.ts; docs/lxx-derivation.md 'Layer 2'; story
// mw-u2w5klk.2), on fixtures, never the network. The counts it is held to are the probe's (docs/sources/lxx-derivation-probe.md).
// tests/fixtures/lxx/tagnt-slice.tsv is B1a's slice (its first 3,683 rows; tests/unit/lxx-layer1.test.ts says how they were cut) and after them the rows
// of the pinned TAGNT the parser learns from for these words: for every ending rule that reaches a TBESG lemma while parsing a word of Gen 1, Ps 22 or
// John 1 (with John hidden or not), the rows of six of the rule's lemmas and a sixth of the rest, or of all of them where the thinning changed a word's
// answer; a row for each part of speech the New Testament gives each lemma reached; every pair of forms an analogy look-up meets; and for John 1's
// forms, rows enough to keep layer 1's answer. Checked against the whole of TAGNT and TBESG when the slice was made: every word of the three chapters
// has the same layer, lemma, parsing and candidates (and in John the parser's first candidate) as with the whole files. So, as in B1a's slice, a
// candidate's support in a fixture run is not the New Testament's count; the answers are.
// tbesg-slice.txt is the rows of the pinned TBESG (cut to its first seven columns, the definitions dropped) of every lemma a rule reaches for those words.
// tagnt-jhn-1.tsv is TAGNT's rows for John 1 in NA28 (829 words), cut as the slice is; swete-jhn-1.csv is the same words in the shape of Swete's two files,
// so lxx:derive reads John 1 as a book, and the rows say what each word is (the known answer).
// The agreement check (mw-u2w5klk.3, tests/unit/lxx-agreement.test.ts) runs after layers 1 and 2, so what they settle is read before it (`beforeCheck`).
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';
import { VIA_ADJECTIVE_ENDING, VIA_NEUTER_PLURAL, VIA_NOMINATIVE, VIA_VOCATIVE, completeReadings } from '../../scripts/lxx/complete';
import {
  DERIVED_HEADER,
  NOTE_ANALOGY,
  NOTE_CAPITAL_NAME,
  NOTE_FORM_NAME,
  NOTE_INDECLINABLE,
  NOTE_NOT_IN_NT,
  NOTE_NO_CANDIDATE,
  NOTE_BESIDE,
  NOTE_THIN,
  PENDING_HEADER,
  deriveBook,
  isDerived,
  runDerive,
  supportOf,
  train,
  tsvOf,
  type BookResult,
  type DeriveInput,
  type DerivedWord,
  type Layer,
  type PendingWord,
  type WordCandidate,
} from '../../scripts/lxx/derive';
import {
  GOVERN_MAX_NOMINATIVE,
  GOVERN_MIN_SHARE,
  GOVERN_MIN_WORDS,
  LONE_MIN_ANALOGY_SUPPORT,
  LONE_MIN_STEM_SUPPORT,
  NO_NAMES,
  PARSER_DOMINANT,
  byAnalogy,
  caseOf,
  dictionaryLemma,
  dictionaryRows,
  formNameLemma,
  formNameReadings,
  indeclinableNames,
  nearNameSpellings,
  isCapital,
  isThinLone,
  nameBesideMorpheus,
  nameOtherGender,
  nameCandidates,
  parse,
  prepositionCases,
  ruleOf,
  settleParsed,
  trainParser,
  unaugment,
  type Candidate,
} from '../../scripts/lxx/parser';
import { applyChoices, readChoices, sameLemma } from '../../scripts/lxx/choices';
import { sweteTokens } from '../../scripts/lxx/swete';
import { readTagnt, type TagntRow } from '../../scripts/lxx/tagnt';
import { fits, readTbesg, readTbesgNames } from '../../scripts/lxx/tbesg';

const FIXTURES = 'tests/fixtures/lxx';
const fixture = (file: string): string => readFileSync(join(FIXTURES, file), 'utf8');
const tagnt = [fixture('tagnt-slice.tsv')];
const tbesg = fixture('tbesg-slice.txt');
function swete(file: string, input: Partial<DeriveInput> = {}): DeriveInput {
  const [versification, words] = fixture(file).split('\n\n');
  return { versification, words, tagnt, tbesg, ...input };
}
const GEN_1 = swete('swete-gen-1.csv');
const PSA_22 = swete('swete-psa-22.csv');
// John's own rows go in too, to show --hide keeps them out of the parser as well as the form index
const JHN_1 = swete('swete-jhn-1.csv', { tagnt: [...tagnt, fixture('tagnt-jhn-1.tsv')] });

const tmpDirs: string[] = [];
const tmp = (): string => {
  const dir = mkdtempSync(join(tmpdir(), 'lampas-lxx-'));
  tmpDirs.push(dir);
  return dir;
};
afterAll(() => tmpDirs.forEach((dir) => rmSync(dir, { recursive: true, force: true })), HOOK_TIMEOUT_MS);

const run = (input: DeriveInput, argv: string[], outDir = tmp(), log?: (line: string) => void): Promise<BookResult> => runDerive(argv, { input, outDir, log });
const nfc = (s: string): string => s.normalize('NFC');
const outOf = (result: BookResult, ref: string): DerivedWord | PendingWord => [...result.derived, ...result.pending].find((w) => w.ref === ref)!;
function wordOf(result: BookResult, display: string): { ref: string; form: string; out: DerivedWord | PendingWord } {
  const word = result.words.find((w) => nfc(w.display) === nfc(display));
  if (!word) throw new Error(`no word ${display}`);
  return { ...word, out: outOf(result, word.ref) };
}
const layerOf = (w: DerivedWord | PendingWord): Layer | undefined => (isDerived(w) ? w.layer : undefined);
const has = (cs: readonly Candidate[] | readonly { lemma: string; morph: string }[], lemma: string, morph: string): boolean =>
  cs.some((c) => c.lemma === lemma && c.morph === morph);

describe("layer 2 on Swete's Gen 1 and Ps 22 (npm run lxx:derive -- --book gen)", async () => {
  const gen = await run(GEN_1, ['--book', 'gen']);
  const psa = await run(PSA_22, ['--book', 'psa']);

  it('settles 21 words in layer 2 and leaves 185 pending (the probe had 28 and 178; mw-u2w5klk.28 and .30 leave the lone candidates on thin support pending: 5 of them here are analogy’s, Συναχθήτω and four more imperatives)', () => {
    expect(gen.beforeCheck.derived.filter((w) => w.layer === 1)).toHaveLength(545);
    expect(gen.beforeCheck.derived.filter((w) => w.layer === 2)).toHaveLength(21);
    expect(gen.beforeCheck.pending).toHaveLength(185);
    const thinByAnalogy = gen.beforeCheck.pending.filter((w) => w.notes.includes(NOTE_ANALOGY) && w.notes.includes(NOTE_THIN));
    expect(thinByAnalogy.map((w) => w.ref)).toEqual(['Gen.1:9#5', 'Gen.1:9#16', 'Gen.1:11#5', 'Gen.1:20#5', 'Gen.1:24#5']);
    expect(psa.beforeCheck.derived.filter((w) => w.layer === 2)).toHaveLength(2);
    expect(psa.beforeCheck.pending).toHaveLength(24);
  });

  it('gives ἕρπον[τι both the masculine and the neuter participle (the agreement check, B2, will pick)', () => {
    const w = wordOf(gen, 'ἕρπον[τι');
    expect(w.ref).toBe('Gen.1:30#17');
    expect(has(w.out.candidates, 'ἕρπω', 'V-PAP-DSM')).toBe(true);
    expect(has(w.out.candidates, 'ἕρπω', 'V-PAP-DSN')).toBe(true);
    expect(w.out.notes).toContain(NOTE_NOT_IN_NT);
  });

  it('finds no candidate for Γενηθήτωσαν, by rule or by analogy, as the probe found', () => {
    const w = wordOf(gen, 'Γενηθήτωσαν');
    expect(parse(w.form, gen.parser)).toEqual([]);
    expect(w.out.candidates).toEqual([]);
    expect(w.out.notes).toContain(NOTE_NO_CANDIDATE);
  });

  it('leaves μακρότητα (Ps 22:6) with no candidate because TBESG lists μακρότης masculine; a feminine entry would reopen it', () => {
    const w = wordOf(psa, 'μακρότητα');
    expect(w.out.candidates).toEqual([]);
    expect(w.out.notes).toContain(NOTE_NO_CANDIDATE);
    const row = tbesg.split('\n').find((l) => nfc(l.split('\t')[3] ?? '') === nfc('μακρότης'))!;
    expect(row.split('\t')[5]).toBe('G:N-M');
    // the gender check is what refuses it: the same run with TBESG's row read as feminine finds the accusative
    return run({ ...PSA_22, tbesg: tbesg.replace(row, row.replace('G:N-M', 'G:N-F')) }, ['--book', 'psa']).then((fixed) => {
      expect(has(outOf(fixed, w.ref).candidates, 'μακρότης', 'N-ASF')).toBe(true);
    });
  });

  it('reads ἐπεφέρετο as ἐπι-φερ-ετο: a compound’s augment undone, and the rule learned the same way from TAGNT', () => {
    const w = wordOf(gen, 'ἐπεφέρετο');
    expect(w.out.candidates.length).toBeGreaterThan(1);
    expect(w.out.candidates.every((c) => c.lemma === 'ἐπιφέρω')).toBe(true);
    expect(has(w.out.candidates, 'ἐπιφέρω', 'V-IPI-3S')).toBe(true);
    expect((w.out.candidates[0] as Candidate).via[0]).toBe('rule: επιφερ-ετο as επιφερ-ω, augment undone (8 lemmas)');
    expect(ruleOf({ form: 'ἐπεφέρετο', lemma: 'ἐπιφέρω', morph: 'V-IPI-3S' })).toEqual({ key: 'aug|ετο', rk: 'ω|V-IPI-3S' });
  });

  it('answers a word the rules cannot by analogy, from a New Testament form of the same stem', () => {
    const byAnalogy = [...gen.derived, ...gen.pending].filter((w) => w.notes.includes(NOTE_ANALOGY));
    expect(byAnalogy.length).toBeGreaterThan(0);
    for (const w of byAnalogy) {
      const form = gen.words.find((x) => x.ref === w.ref)!.form;
      expect(parse(form, gen.parser)).toEqual([]);
      expect(w.candidates.length).toBeGreaterThan(0);
      expect(w.candidates.every((c) => (c as Candidate).via.every((why) => why.startsWith('analogy: ')))).toBe(true);
    }
  });

  it('proposes only TBESG’s lemmas: a lemma taken out of the lexicon is never a candidate', async () => {
    const lexicon = readTbesg(tbesg);
    const lemmas = new Set([...lexicon.values()].flat().map((e) => e.lemma));
    const parsed = [...gen.derived, ...gen.pending].filter((w) => w.notes.includes(NOTE_NOT_IN_NT) && !w.notes.includes(NOTE_ANALOGY));
    expect(parsed.length).toBeGreaterThan(50);
    for (const w of parsed) for (const c of w.candidates) expect(lemmas.has(c.lemma)).toBe(true);
    const without = await run({ ...GEN_1, tbesg: tbesg.split('\n').filter((l) => nfc(l.split('\t')[3] ?? '') !== 'ἕρπω').join('\n') }, ['--book', 'gen']);
    expect(outOf(without, 'Gen.1:30#17').candidates.some((c) => c.lemma === 'ἕρπω')).toBe(false);
  });

  it('settles a parsed word in layer 2 only on one candidate or one with 90% of the support, at 0.75 x its share', () => {
    const layer2 = gen.beforeCheck.derived.filter((w) => w.layer === 2);
    for (const w of layer2) {
      expect(w.candidates.length === 1 || w.candidates[0].share >= PARSER_DOMINANT).toBe(true);
      expect(w.confidence).toBe(Math.round(75 * w.candidates[0].share) / 100);
      expect([w.lemma, w.morph]).toEqual([w.candidates[0].lemma, w.candidates[0].morph]);
    }
    const pendingParsed = gen.beforeCheck.pending.filter((w) => w.candidates.length > 1 && w.notes.includes(NOTE_NOT_IN_NT));
    expect(pendingParsed.length).toBeGreaterThan(0);
    for (const w of pendingParsed) expect(w.candidates[0].share).toBeLessThan(PARSER_DOMINANT);
  });
});

describe('the parts of the parser', () => {
  const variants = (form: string): string[] => unaugment(form).map((v) => `${v.type} ${v.g}`);
  it('undoes a syllabic, a temporal and an ερρ- augment', () => {
    expect(variants('εποιησεν')).toContain('aug ποιησεν');
    expect(variants('ηυξησεν')).toEqual(expect.arrayContaining(['aug ευξησεν', 'aug αυξησεν']));
    expect(variants('ηγαπησεν')).toContain('aug αγαπησεν');
    expect(variants('ωμολογησεν')).toContain('aug ομολογησεν');
    expect(variants('ερριψεν')).toContain('aug ριψεν');
  });
  it('undoes a reduplication, the consonant or its aspirate', () => {
    expect(variants('πεπληρωκα')).toContain('redup πληρωκα');
    expect(variants('τεθεικα')).toContain('redup θεικα');
  });
  it('undoes the augment after a compound’s prefix, elided, aspirated or assimilated, and reads each way once', () => {
    expect(variants('επεφερετο')).toContain('aug επιφερετο');
    expect(variants('απεθανεν')).toContain('aug αποθανεν');
    expect(variants('ενεβλεψεν')).toContain('aug εμβλεψεν');
    expect(variants('συνεκαλεσεν')).toContain('aug συγκαλεσεν');
    expect(variants('εξεβαλεν')).toContain('aug εκβαλεν');
    expect(variants('αφηκεν')).toContain('aug αφεκεν');
    const all = variants('επεφερετο');
    expect(new Set(all).size).toBe(all.length);
  });
  it('keeps a parsing that fits the lemma’s part of speech and a noun’s gender in TBESG, unless the New Testament shows it so', () => {
    const fem = [{ lemma: 'ἀρχή', pos: 'G:N-F' }];
    expect(fits('N-ASF', fem, undefined)).toBe(true);
    expect(fits('N-ASM', fem, undefined)).toBe(false);
    expect(fits('V-PAI-3S', fem, undefined)).toBe(false);
    expect(fits('N-ASM', fem, new Set(['N:M']))).toBe(true);
    expect(fits('ADV', [{ lemma: 'καλός', pos: 'G:A' }], undefined)).toBe(true);
    expect(fits('N-NSM', [{ lemma: 'x', pos: 'G:N-M/F' }], undefined)).toBe(true);
    expect(fits('N-NSN', [{ lemma: 'x', pos: 'G:N-M/F' }], undefined)).toBe(false);
  });
  it('takes one candidate, or one with 90% of the support, at 0.75 x its share', () => {
    const cs = (...supports: number[]): Candidate[] => {
      const total = supports.reduce((s, n) => s + n, 0);
      return supports.map((support, i) => ({ lemma: `l${i}`, morph: 'X', support, share: support / total, via: [] }));
    };
    expect(settleParsed(cs(1))?.confidence).toBe(0.75);
    expect(settleParsed(cs(9, 1))?.confidence).toBe(0.68);
    expect(settleParsed(cs(89, 11))).toBeUndefined();
    expect(settleParsed(cs())).toBeUndefined();
  });
});

describe('the known answer: John 1 with John hidden (npm run lxx:derive -- --book jhn --hide jhn on the fixture)', async () => {
  const jhn = await run(JHN_1, ['--book', 'jhn', '--hide', 'jhn']);
  const gold = readTagnt([fixture('tagnt-jhn-1.tsv')]);
  const answer = new Map(jhn.words.map((w, i) => [w.ref, gold[i]]));

  it('reads the 829 words of John 1, each against TAGNT’s own row', () => {
    expect(jhn.words).toHaveLength(829);
    expect(gold).toHaveLength(829);
    jhn.words.forEach((w, i) => expect(nfc(w.display)).toBe(nfc(gold[i].form)));
    // a lemma only John has (Nathanael) is in the input but never reaches the parser
    expect(gold.some((r) => r.lemma === nfc('Ναθαναήλ'))).toBe(true);
    expect(jhn.parser.ntPos.has(nfc('Ναθαναήλ'))).toBe(false);
  });

  it('the parser’s first candidate alone is right on the lemma for about 80.8% and on lemma and parsing for about 69.2% of the words it analyses', () => {
    let analysed = 0;
    let lemma = 0;
    let full = 0;
    for (const w of jhn.words) {
      const out = outOf(jhn, w.ref);
      // a word the New Testament has elsewhere is parsed as a second method; a word it lacks has the parser's candidates already
      const top = out.notes.includes(NOTE_NOT_IN_NT) ? out.candidates[0] : parse(w.form, jhn.parser)[0];
      if (!top) continue;
      analysed++;
      const g = answer.get(w.ref)!;
      if (top.lemma === g.lemma) {
        lemma++;
        if (top.morph === g.morph) full++;
      }
    }
    expect(Math.abs(analysed - 681)).toBeLessThanOrEqual(10);
    expect(Math.abs((100 * lemma) / analysed - 80.8)).toBeLessThanOrEqual(3);
    expect(Math.abs((100 * full) / analysed - 69.2)).toBeLessThanOrEqual(3);
  });

  it('settles 16 words in layer 2, every one right (25 before mw-u2w5klk.28 left six rule candidates, and .30 three of analogy’s, on thin support pending)', () => {
    const layer2 = jhn.beforeCheck.derived.filter((w) => w.layer === 2);
    expect(layer2).toHaveLength(16);
    expect(jhn.beforeCheck.pending.filter((w) => w.notes.includes(NOTE_THIN))).toHaveLength(9);
    expect(jhn.beforeCheck.pending.filter((w) => w.notes.includes(NOTE_THIN) && w.notes.includes(NOTE_ANALOGY)).map((w) => w.ref)).toEqual(['Jhn.1:22#10', 'Jhn.1:32#6', 'Jhn.1:51#11']);
    for (const w of layer2) expect([w.lemma, w.morph]).toEqual([answer.get(w.ref)!.lemma, answer.get(w.ref)!.morph]);
    expect(jhn.beforeCheck.derived.filter((w) => w.layer === 1)).toHaveLength(673);
  });
});

const GREEK = /[Ͱ-Ͽἀ-῿]/;

describe('--word and the files', async () => {
  it('--word Gen.1:20#13 prints each candidate’s lemma, parsing, support and the rule that produced it, and writes nothing', async () => {
    const lines: string[] = [];
    const outDir = tmp();
    const result = await run(GEN_1, ['--word', 'Gen.1:20#13'], outDir, (line) => lines.push(line));
    const out = outOf(result, 'Gen.1:20#13');
    expect(layerOf(out)).toBeUndefined();
    expect(out.candidates.length).toBeGreaterThan(1);
    const text = lines.join('\n');
    expect(lines[0]).toMatch(/^Gen\.1:20#13 /);
    for (const c of out.candidates as Candidate[]) {
      expect(text).toContain(`${c.lemma} ${c.morph}: support ${c.support}`);
      for (const why of c.via) expect(text).toContain(why);
      // a vocative offered beside a nominative plural or neuter (complete.ts, mw-u2w5klk.287) and a neuter plural nominative beside an accusative (mw-u2w5klk.380) are no rule's; every other candidate is
      if (c.via[0] === VIA_VOCATIVE || c.via[0] === VIA_NEUTER_PLURAL) expect(c.beside).toBe(true);
      else expect(c.via[0]).toMatch(/^rule: /);
    }
    expect(() => readFileSync(join(outDir, 'derived', 'gen.tsv'))).toThrow();
  });

  for (const [name, input, book] of [['Gen 1', GEN_1, 'gen'], ['Ps 22', PSA_22, 'psa']] as const) {
    it(`never carry the pinned text’s form for a ref in ${name}, and hold Greek only in the lemma and candidates`, async () => {
      const outDir = tmp();
      const result = await run(input, ['--book', book], outDir);
      expect(result.derived.some((w) => w.layer === 2)).toBe(true);
      const tokens = new Map(sweteTokens(input.versification, input.words).words.map((w) => [w.ref, w]));
      for (const [kind, header] of [['derived', DERIVED_HEADER], ['pending', PENDING_HEADER]] as const) {
        const rows = readFileSync(join(outDir, kind, `${book}.tsv`), 'utf8').trimEnd().split('\n').slice(1).map((l) => l.split('\t'));
        const ownData = new Set(['lemma', 'candidates'].map((c) => header.indexOf(c)));
        for (const row of rows) {
          const token = tokens.get(row[0])!;
          row.forEach((cell, i) => {
            if (ownData.has(i)) return;
            expect(cell).not.toMatch(GREEK);
            expect(cell.includes(token.display) || cell.includes(token.form)).toBe(false);
          });
        }
      }
    });
  }

  it('come out the same bytes whatever the order of the TAGNT rows', async () => {
    const a = tmp();
    const b = tmp();
    await run(GEN_1, ['--book', 'gen'], a);
    const lines = tagnt[0].trimEnd().split('\n');
    await run({ ...GEN_1, tagnt: [[...lines].reverse().join('\n')] }, ['--book', 'gen'], b);
    for (const kind of ['derived', 'pending']) {
      expect(readFileSync(join(b, kind, 'gen.tsv'), 'utf8')).toBe(readFileSync(join(a, kind, 'gen.tsv'), 'utf8'));
    }
  });
});

// ---------------------------------------------------------------- B6 (mw-u2w5klk.13): an indeclinable name gets every case of its gender
// The names of Gen 2-5 that M1 (mw-u2w5klk.8) had to guess for want of a case: Ἀδάμ (no accusative), Ἐνώχ (no dative), Καινάν (listed under καινός and
// Κάϊν only), Ἰωβέλ (one candidate, a feminine accusative). The input is small and made for the test: TAGNT's rows are the ones the real file gives these
// names (Luke 3, Heb 11, Matt 1) in the shape of the real file, TBESG's rows are the real ones with their text; a declined name (Ἰησοῦς) and a common noun stand beside them.
describe('an indeclinable name offers every case of its gender (B6)', async () => {
  const tagntRow = (ref: string, form: string, strong: string, morph: string, lemma: string): string => `${ref}=NKO\t${form} (x)\tgloss\t${strong}=${morph}\t${lemma}=gloss\tNA28+`;
  const rows = [
    tagntRow('Luk.3.38#10', 'Ἀδάμ', 'G0076', 'N-GSM-P', 'Ἀδάμ'),
    tagntRow('Rom.5.14#3', 'Ἀδάμ', 'G0076', 'N-GSM-P', 'Ἀδάμ'),
    tagntRow('1Co.15.22#6', 'Ἀδὰμ', 'G0076', 'N-DSM-P', 'Ἀδάμ'),
    tagntRow('1Co.15.45#9', 'Ἀδάμ', 'G0076', 'N-NSM-P', 'Ἀδάμ'),
    tagntRow('Luk.3.37#5', 'Ἑνώχ', 'G1802', 'N-GSM-P', 'Ἐνώχ'),
    tagntRow('Heb.11.5#2', 'Ἑνώχ', 'G1802', 'N-NSM-P', 'Ἐνώχ'),
    tagntRow('Mat.1.1#4', 'Ἰησοῦ', 'G2424', 'N-GSM-P', 'Ἰησοῦς'),
    tagntRow('Mat.1.16#9', 'Ἰησοῦς', 'G2424', 'N-NSM-P', 'Ἰησοῦς'),
    tagntRow('Mat.1.25#7', 'Ἰησοῦν', 'G2424', 'N-ASM-P', 'Ἰησοῦς'),
    tagntRow('Joh.1.1#4', 'λόγος', 'G3056', 'N-NSM', 'λόγος'),
    tagntRow('Joh.1.14#2', 'λόγον', 'G3056', 'N-ASM', 'λόγος'),
    // the one pair of forms the rule -ελ for -ηλ is learned from
    tagntRow('Mat.1.12#9', 'Σαλαθιέλ', 'G4528', 'N-ASM-P', 'Σαλαθιήλ'),
    // Ἰούδας declines (Ἰούδαν), though TBESG's entry says indecl. of the tribe's spelling; a place in the neuter seen once; a woman of Magdala, not tagged a name
    tagntRow('Mat.1.2#9', 'Ἰούδαν', 'G2455', 'N-ASM-P', 'Ἰούδας'),
    tagntRow('Mat.1.3#1', 'Ἰούδας', 'G2455', 'N-NSM-P', 'Ἰούδας'),
    tagntRow('Mat.1.3#9', 'Ἰούδα', 'G2455', 'N-GSM-P', 'Ἰούδας'),
    tagntRow('Act.28.15#9', 'Φόρου', 'G5410', 'N-GSN-L', 'Φόρον'),
    tagntRow('Luk.8.2#9', 'Μαγδαληνή', 'G3094', 'N-NSF', 'Μαγδαληνή'),
    tagntRow('Luk.8.3#9', 'Μαγδαληνή', 'G3094', 'N-ASF', 'Μαγδαληνή'),
  ];
  const tbesgRows = [
    'G0076\tG0076 = the Greek of\tH0121G\tἈδάμ\tAdam\tN:N-M-P\tAdam\t <b>Ἀδάμ</b>, ὁ indecl. (Heb. אָדָם), <BR /> <b>Adam</b>',
    'G1802\tG1802 =\tG1802\tἘνώχ\tEnōch\tN:N-M-P\tEnoch\t <b>Ἐνώχ</b>, ὁ, indecl. (Heb. חֲנוֹךְ), <BR /> <b>Enoch</b>',
    'G2424\tG2424 =\tG2424\tἸησοῦς\tIēsous\tN:N-M-P\tJesus\t <b>Ἰησοῦς</b>, -οῦ, ὁ, <BR /> <b>Jesus</b>',
    'G2536\tG2536G =\tG2536G\tΚαϊνάν, Καϊνάμ\tKainan, Kainam\tN:N-M-P\tCainan\t <b>Καινάμ</b> (T, Καϊ-; Rec. Καϊνάν), ό, indecl. (Heb. קֵינָן), <BR /> <b>Cainam, Cainan</b>',
    'G4528\tG4528 =\tG4528\tΣαλαθιήλ\tSalathiēl\tN:N-M-P\tSalathiel\t <b>Σαλαθιήλ</b>, ὁ, indecl.',
    'G7745\tG7745 =\tG7745\tἸωβήλ\tIōbēl\t\ta ram\t Ἰωβήλ, see: Ἰωβήδ.<BR /> <b>Ἰωβήδ</b> (WH, -βήλ, Lk, l.with; Rec., RV, Ὠβήδ), ὁ, indecl., <BR /> <b>Jobed</b>',
    'G2455\tG2455 =\tG2455\tἸούδας\tIoudas\tN:N-M-P\tJudah\t <b>Ἰούδας</b>, -α, ὁ, <BR /> <b>Judah</b>, <b>Ἰούδα</b>, ὁ, indecl. (Heb. יְהוּדָה), <BR /> the tribe',
    'G3056\tG3056 =\tG3056\tλόγος\tlogos\tG:N-M\tword\t <b>λόγος</b>, ὁ, <BR /> <b>word</b>',
  ];
  const words = ['Ἀδὰμ', 'Ἑνὼχ', 'Καινὰν', 'Ἰωβέλ·', 'Ἰησοῦν', 'λόγον', 'Λόγος', 'ἀδὰμ'];
  const [ADAM, ENOCH, KAINAN, IOBEL, IESOUN, LOGON, LOGOS_CAPITAL, ADAM_LOWER] = words.map((_, i) => `Gen.2:19#${i + 1}`);
  const input: DeriveInput = {
    versification: '1\tGen.2:19',
    words: words.map((w, i) => `${i + 1}\t${w}`).join('\n'),
    tagnt: [rows.join('\n')],
    tbesg: tbesgRows.join('\n'),
  };
  const trained = train(input);
  const got = deriveBook(input, 'gen', undefined, trained);
  const without = deriveBook(input, 'gen', undefined, { ...trained, parser: { ...trained.parser, names: NO_NAMES } });
  const cases = (w: DerivedWord | PendingWord, lemma: string): string[] => w.candidates.filter((c) => c.lemma === lemma).map((c) => c.morph);
  const ALL_MASCULINE = ['N-NSM', 'N-GSM', 'N-DSM', 'N-ASM', 'N-VSM'];

  it('gives Ἀδάμ its accusative and vocative, which the New Testament never prints (Gen 2:19, 2:21, 3:9)', () => {
    const out = outOf(got, ADAM);
    expect(isDerived(out)).toBe(false);
    expect(cases(out, 'Ἀδάμ').sort()).toEqual([...ALL_MASCULINE].sort());
    // what TAGNT has stays first, with its counts; the new ones come after, counted apart
    expect(out.candidates.slice(0, 3).map((c) => supportOf(c))).toEqual(['2', '1', '1']);
    expect(out.candidates.slice(0, 3).every((c) => c.support > 0)).toBe(true);
    const added = out.candidates.slice(3);
    expect(added.map((c) => c.morph).sort()).toEqual(['N-ASM', 'N-VSM']);
    expect(added.every((c) => supportOf(c) === 'name')).toBe(true);
  });

  it('gives Ἐνώχ its dative, accusative and vocative (Gen 4:18)', () => {
    expect(cases(outOf(got, ENOCH), 'Ἐνώχ').sort()).toEqual([...ALL_MASCULINE].sort());
  });

  it('gives the name Καϊνάν to Καινάν, which TBESG lists under a pair of lemmas and the parser read as καινός or Κάϊν (Gen 5:12)', () => {
    const out = outOf(got, KAINAN);
    expect(isDerived(out)).toBe(false);
    expect(cases(out, 'Καϊνάν').sort()).toEqual([...ALL_MASCULINE].sort());
    expect(out.candidates.every((c) => c.lemma === 'Καϊνάν' || c.lemma !== 'Καϊνάμ')).toBe(true);
  });

  it('gives Ἰωβήλ the masculine, which TBESG’s text says (ὁ, indecl.), beside the parser’s accusative (Gen 4:20)', () => {
    const out = outOf(got, IOBEL);
    expect(isDerived(out)).toBe(false);
    expect(cases(out, 'Ἰωβήλ').sort()).toEqual([...ALL_MASCULINE].sort());
    expect(out.candidates.some((c) => c.morph.endsWith('F'))).toBe(false);
  });

  it('changes no other word: a declined name, a common noun, a capital that is no name and a name in lower case keep their candidates', () => {
    const changed = got.words.map((w) => w.ref).filter((ref) => JSON.stringify(outOf(got, ref)) !== JSON.stringify(outOf(without, ref)));
    expect(changed.sort()).toEqual([ADAM, ENOCH, KAINAN, IOBEL].sort());
    for (const ref of [IESOUN, LOGON, LOGOS_CAPITAL, ADAM_LOWER]) expect(outOf(got, ref)).toEqual(outOf(without, ref));
    expect(outOf(got, IESOUN).candidates.some((c) => supportOf(c) === 'name')).toBe(false);
  });

  it('notes why a name waits, and leaves the word for the model: pending, not settled by the parser’s one candidate', () => {
    for (const ref of [ADAM, ENOCH, KAINAN, IOBEL]) {
      const out = outOf(got, ref);
      expect(isDerived(out)).toBe(false);
      expect(out.notes).toContain(NOTE_INDECLINABLE);
      expect(out.notes).not.toContain(NOTE_NO_CANDIDATE);
    }
    // before the rule the parser had settled Ἰωβέλ on its single candidate, in layer 2; since mw-u2w5klk.28 that candidate, on thin stem support, waits too,
    // so without the rule the word is the parser's one reading for the model, and with it every case of its gender
    const alone = outOf(without, IOBEL);
    expect(isDerived(alone)).toBe(false);
    expect(alone.notes).toContain(NOTE_THIN);
    // (the listing's own shape rule, complete.ts gapReadings, offers the form Ἰωβέλ as a name beside a rule's guess at another spelling, mw-u2w5klk.787: those are `beside`; the parser's reading is still the one without the names rule)
    expect(alone.candidates.filter((c) => !c.beside)).toHaveLength(1);
    expect(outOf(got, IOBEL).candidates.length).toBeGreaterThan(1);
  });

  it('writes the new candidates’ support as the word name, in the pending file', () => {
    const text = tsvOf(got).pending;
    expect(text).toContain('Ἀδάμ/N-ASM/name');
    expect(text).toContain('Ἰωβήλ/N-VSM/name');
  });

  it('finds an indeclinable name by the New Testament’s one spelling in several cases, or by TBESG saying indecl.', () => {
    const { names } = trained.parser;
    const entryOf = (lemma: string): { genders: readonly string[] } | undefined => names.lemma.get(nfc(lemma));
    expect(entryOf('Ἀδάμ')?.genders).toEqual(['M']);
    expect(entryOf('Ἐνώχ')?.genders).toEqual(['M']);
    expect(entryOf('Σαλαθιήλ')?.genders).toEqual(['M']);
    expect(entryOf('Καϊνάν')?.genders).toEqual(['M']);
    expect(entryOf('Καϊνάμ')?.genders).toEqual(['M']);
    expect(entryOf('Ἰωβήλ')?.genders).toEqual(['M']);
    // Ἰησοῦς declines (Ἰησοῦν), whatever one of its spellings does in two cases
    expect(entryOf('Ἰησοῦς')).toBeUndefined();
    expect(entryOf('λόγος')).toBeUndefined();
    // the New Testament's own declension beats a line of TBESG's text; one case seen once is no evidence; a lemma tagged no name is no name
    expect(entryOf('Ἰούδας')).toBeUndefined();
    expect(entryOf('Φόρον')).toBeUndefined();
    expect(entryOf('Μαγδαληνή')).toBeUndefined();
  });
});

// A capitalised form that no lexicon has (story mw-u2w5klk.19, B8): 10,849 words of the 39 books are names in neither TAGNT nor TBESG (Γαιδάδ Gen 4:18, Σελλά
// Gen 4:19, Θόβελ Gen 4:22, Εὑειλάτ Gen 2:11), each a forced guess. The form is read as its own lemma where its ending looks indeclinable. The input is made for
// the test, in the shape of the real files, with the words in the order and the marks Swete prints around them.
describe('a capitalised no-candidate form is its own lemma where its ending looks indeclinable (B8)', async () => {
  const tagntRow = (ref: string, form: string, strong: string, morph: string, lemma: string): string => `${ref}=NKO\t${form} (x)\tgloss\t${strong}=${morph}\t${lemma}=gloss\tNA28+`;
  const kai = 'καὶ';
  const words = [
    kai, 'Γαιδάδ,', kai, 'Σελλά.', kai, 'Θόβελ·', 'Θόβελ', kai, 'Εὑειλάτ,', kai, 'γαιδὰδ', kai, 'Ἰωναθὰν', kai, 'Βαναίας', kai, 'Γοδολίαν', kai, 'Μειχαία', kai, 'Μωσῇ', kai, 'Ὤ',
    // Gen 4:19: a name that opens its verse
    'Θόβελ',
  ];
  const at = (display: string, nth = 1): string => {
    const i = words.map((w, j) => [w, j] as const).filter(([w]) => nfc(w) === nfc(display))[nth - 1][1];
    return i < words.length - 1 ? `Gen.4:18#${i + 1}` : 'Gen.4:19#1';
  };
  const input: DeriveInput = {
    versification: `1\tGen.4:18\n${words.length}\tGen.4:19`,
    words: words.map((w, i) => `${i + 1}\t${w}`).join('\n'),
    tagnt: [tagntRow('Mat.1.2#2', 'καὶ', 'G2532', 'CONJ', 'καί')],
    tbesg: 'G2532\tG2532 =\tG2532\tκαί\tkai\tG:CONJ\tand\t <b>καί</b>',
  };
  const got = deriveBook(input, 'gen');
  const lemmaCases = (w: DerivedWord | PendingWord): string[] => [...new Set(w.candidates.map((c) => `${c.lemma}`))];
  const ALL = ['N', 'G', 'D', 'A', 'V'].flatMap((c) => ['M', 'F', 'N'].map((g) => `N-${c}S${g}`));

  it('gives Γαιδάδ, Σελλά, Θόβελ, Εὑειλάτ and Ἰωναθάν a candidate in every case of every gender, the form being the lemma', () => {
    for (const [display, lemma] of [['Γαιδάδ,', 'Γαιδάδ'], ['Σελλά.', 'Σελλά'], ['Θόβελ·', 'Θόβελ'], ['Εὑειλάτ,', 'Εὑειλάτ'], ['Ἰωναθὰν', 'Ἰωναθάν']] as const) {
      const out = outOf(got, at(display));
      expect(isDerived(out), lemma).toBe(false);
      expect(lemmaCases(out), lemma).toEqual([nfc(lemma)]);
      expect(out.candidates.map((c) => c.morph).sort(), lemma).toEqual([...ALL].sort());
      expect(out.candidates.every((c) => supportOf(c) === 'form'), lemma).toBe(true);
      expect(out.notes, lemma).toContain(NOTE_FORM_NAME);
      expect(out.notes, lemma).not.toContain(NOTE_NO_CANDIDATE);
    }
  });

  it('writes a Σελλὰ with its grave as the acute lemma, and the support as the word form, in the pending file', () => {
    expect(lemmaCases(outOf(got, at('Σελλά.')))).toEqual(['Σελλά']);
    const text = tsvOf(got).pending;
    expect(text).toContain('Γαιδάδ/N-NSM/form');
    expect(text).toContain('Εὑειλάτ/N-VSN/form');
  });

  it('holds out a word in lower case, and a name that opens a clause or a verse', () => {
    // Θόβελ after the high point of 'Θόβελ·', and Θόβελ first in Gen 4:19
    expect(at('Θόβελ', 1)).toBe('Gen.4:18#7');
    expect(at('Θόβελ', 2)).toBe('Gen.4:19#1');
    // the layers hold it out; the listing (complete.ts, mw-u2w5klk.448) reads a clause's first word with an ending only a Hebrew name has as a name, beside, so no word is settled by it
    const layers = (ref: string): DerivedWord | PendingWord => [...got.beforeCheck.derived, ...got.beforeCheck.pending].find((w) => w.ref === ref)!;
    // and a word in lower case: the layers hold it out; the listing reads γαιδὰδ from Γαιδάδ, which the text writes with a capital (mw-u2w5klk.938), beside
    expect(layers(at('γαιδὰδ')).candidates).toEqual([]);
    expect(layers(at('γαιδὰδ')).notes).toContain(NOTE_NO_CANDIDATE);
    const lower = outOf(got, at('γαιδὰδ'));
    expect(lemmaCases(lower)).toEqual([nfc('Γαιδάδ')]);
    expect(lower.candidates.every((c) => c.beside === true && c.source === 'form')).toBe(true);
    for (const nth of [1, 2]) {
      expect(layers(at('Θόβελ', nth)).candidates).toEqual([]);
      expect(layers(at('Θόβελ', nth)).notes).toContain(NOTE_NO_CANDIDATE);
      const listed = outOf(got, at('Θόβελ', nth));
      expect(listed.candidates.length).toBeGreaterThan(0);
      expect(listed.candidates.every((c) => c.lemma === nfc('Θόβελ') && c.beside === true && c.source === 'form')).toBe(true);
    }
  });

  it('holds out the endings Greek declines: -ς, -ν after a vowel with no acute on it, a vowel with no acute, a circumflex, a word of two letters', () => {
    // the layers hold them out; the listing (complete.ts, mw-u2w5klk.380) offers a name in -ς its nominative beside, and (mw-u2w5klk.461) a name in a Greek oblique ending its nominative; Ὤ no reading
    const layers = (ref: string): DerivedWord | PendingWord => [...got.beforeCheck.derived, ...got.beforeCheck.pending].find((w) => w.ref === ref)!;
    for (const display of ['Βαναίας', 'Γοδολίαν', 'Μειχαία', 'Μωσῇ', 'Ὤ']) expect(layers(at(display)).candidates, display).toEqual([]);
    expect(outOf(got, at('Ὤ')).candidates).toEqual([]);
    // Γοδολίαν and Μωσῇ are oblique cases of a Greek-declined name (story mw-u2w5klk.461): its nominative as the lemma, beside, never settling
    expect(outOf(got, at('Γοδολίαν')).candidates.map((c) => `${c.lemma} ${c.morph}`)).toContain(nfc('Γοδολίας N-ASM'));
    expect(outOf(got, at('Μωσῇ')).candidates.map((c) => `${c.lemma} ${c.morph}`)).toContain(nfc('Μωσῆς N-DSM'));
    for (const display of ['Γοδολίαν', 'Μωσῇ']) expect(outOf(got, at(display)).candidates.every((c) => c.beside === true), display).toBe(true);
    // Μειχαία is a case of the name Μειχαίας (story mw-u2w5klk.448): beside, never settling
    expect(outOf(got, at('Μειχαία')).candidates.map((c) => `${c.lemma} ${c.morph}`)).toContain(nfc('Μειχαίας N-GSM'));
    expect(outOf(got, at('Μειχαία')).candidates.every((c) => c.beside === true)).toBe(true);
    // a name in -ς: its nominative, (story mw-u2w5klk.448) the genitive of the feminine in -α it may be, and (story mw-u2w5klk.698) the masculine genitive Swete writes as the nominative
    expect(outOf(got, at('Βαναίας')).candidates.map((c) => `${c.lemma} ${c.morph}`)).toEqual([nfc('Βαναίας N-NSM'), nfc('Βαναίας N-NSF'), nfc('Βαναία N-GSF'), nfc('Βαναίας N-GSM')]);
  });

  it('takes the ending rule on the form alone', () => {
    const lemmas: Array<[string, string | undefined]> = [
      ['Γαιδάδ', 'Γαιδάδ'], // a consonant other than ς and ν
      ['Ἰεροβοὰμ', 'Ἰεροβοάμ'], // the grave is the acute
      ['Δὰν', 'Δάν'], // -ν after an acute or grave on α or ω: Hebrew names (Ἰωναθάν, Χεβρών)
      ['Χεβρὼν', 'Χεβρών'],
      ['Σελλά', 'Σελλά'], // an acute or grave on a final vowel
      ['Νεφθαλεί', 'Νεφθαλεί'],
      ['Ἰερειχὼ', 'Ἰερειχώ'],
      ['Μανασσή', 'Μανασσή'],
      ['Βαναιού', 'Βαναιού'],
      ['Βαναίας', undefined], // -ς
      ['Μωσῆς', undefined],
      ['Ἀμορραίων', undefined], // -ν after a circumflex, or with the accent earlier
      ['Χαναναῖον', undefined],
      ['Γοδολίαν', undefined],
      ['Μειχαία', undefined], // no accent on the vowel
      ['Μωσῇ', undefined],
      ['Ὤ', undefined],
      ['Ἀπελθέ', undefined], // -έ: a vocative or a verb with its enclitic
      ['Βηρσάβεε', 'Βηρσάβεε'], // -ε after an ε (mw-u2w5klk.418): Beersheba, Ζέβεε
      ['Ἐσθεῖε', 'Ἐσθεῖε'], // -ε after a vowel that carries an accent: Ἀδωναῖε, Μανῶε, Γελβοῦε
      ['Μανῶε', 'Μανῶε'],
      ['Νοό', 'Νοό'], // -ο with the acute on it
      ['Ἀχειρὲ', 'Ἀχειρέ'], // an accent (the grave too) on the last ε after a consonant is a Hebrew name's (Num.1:15#3, mw-u2w5klk.510); an aorist imperative's -θέ, -πέ, -βέ, -δέ is not (Ἀπελθέ)
      ['Ἔσθιε', undefined], // an unaccented vowel before the ε: an imperative
      ['Ἀκούϊε', undefined], // a diaeresis is not an accent
      ['γαιδάδ', undefined], // lower case
    ];
    for (const [form, lemma] of lemmas) expect(formNameLemma(nfc(form)), form).toBe(lemma === undefined ? undefined : nfc(lemma));
  });
});

describe('a lemma cell with a stray mark, and a lemma that differs by a diaeresis (B8)', () => {
  it('drops the mark that ends a TBESG lemma, as the name reader does (Ἆπις;, Μακαλωθ·)', () => {
    const rows = [
      'G0001\tG0001 =\tG0001\tἌπις;\tApis\tG:N-F\tApis\t <b>Ἄπις</b>',
      'G0002\tG0002 =\tG0002\tΜακαλωθ·\tMakaloth\tN:N-F-P\tMakaloth\t <b>Μακαλωθ</b>, indecl.',
    ].join('\n');
    const lexicon = readTbesg(rows);
    expect([...lexicon.values()].flat().map((e) => e.lemma).sort()).toEqual(['Μακαλωθ', 'Ἄπις'].sort());
    expect(readTbesgNames(rows).map((n) => n.lemma)).toEqual(['Μακαλωθ']);
  });
});

// Esther and Lamentations under the 3% bar on words with no candidate (story mw-u2w5klk.20, B9). The Governor's answer (2026-11-02, "A: Count only words with no
// candidate"): a name read from its own form is not a guess; the bar counts the words no source gave a candidate. Two causes were left, each a general rule.
// The rows are the real sources': Esther 1:1 prints `⸂[1] ΕΤΟΥΣ δευτέρου` (the additions carry the editor's verse numbers, `[1]`, 257 tokens in Swete's file, 106 of
// Esther's 181 words with no candidate) and Lamentations 1:2 opens `Βήθ. Κλαίουσα ἔκλαυσεν` (the acrostic's letter names, 62 words, each a whole sentence).
describe("the editor's verse numbers are not words, and a letter name that is a sentence of its own is read as a name (B9)", async () => {
  const tagntRow = (ref: string, form: string, strong: string, morph: string, lemma: string): string => `${ref}=NKO\t${form} (x)\tgloss\t${strong}=${morph}\t${lemma}=gloss\tNA28+`;
  const input = (verses: Record<string, string[]>): DeriveInput => {
    const refs = Object.keys(verses);
    let line = 0;
    const starts: string[] = [];
    const lines: string[] = [];
    for (const ref of refs) {
      starts.push(`${line + 1}\t${ref}`);
      for (const w of verses[ref]) lines.push(`${++line}\t${w}`);
    }
    return {
      versification: starts.join('\n'),
      words: lines.join('\n'),
      tagnt: [tagntRow('Mat.1.2#2', 'καὶ', 'G2532', 'CONJ', 'καί')],
      tbesg: 'G2532\tG2532 =\tG2532\tκαί\tkai\tG:CONJ\tand\t <b>καί</b>',
    };
  };

  it('counts a bracketed number as an editor sign: it is left out of the words and not numbered (Esther 1:1)', () => {
    const est = input({ 'Est.1:1': ['⸂[1]', 'ΕΤΟΥΣ', 'δευτέρου', 'τῆς', 'βασιλείας'], 'Est.1:2': ['καὶ', '[2]', 'ἄνθρωπος'] });
    const { words, signs } = sweteTokens(est.versification, est.words, 'est');
    expect(words.map((w) => `${w.ref} ${w.form}`)).toEqual(['Est.1:1#1 ΕΤΟΥΣ', 'Est.1:1#2 δευτέρου', 'Est.1:1#3 τῆς', 'Est.1:1#4 βασιλείας', 'Est.1:2#1 καὶ', 'Est.1:2#2 ἄνθρωπος']);
    expect(signs.map((s) => `${s.verse} ${s.sign}`)).toEqual(['Est.1:1 ⸂[1]', 'Est.1:2 [2]']);
    // a word with a digit that is a Greek numeral (ε᾽, Esther 9:19) is a word, and so is one with brackets round letters
    const odd = input({ 'Est.9:19': ['ε᾽', 'καὶ', 'πληθυ]νέσθωσαν'] });
    expect(sweteTokens(odd.versification, odd.words, 'est').words.map((w) => w.form)).toEqual(['ε᾽', 'καὶ', 'πληθυνέσθωσαν']);
  });

  it('leaves no verse number among the words with no candidate, and the other words keep their order', () => {
    const est = input({ 'Est.1:1': ['⸂[1]', 'Ἰαείρου', '[2]', 'Ἀστὶν'], 'Est.1:2': ['[1]', 'καὶ'] });
    const got = deriveBook(est, 'est');
    expect(got.words.map((w) => w.form)).toEqual(['Ἰαείρου', 'Ἀστὶν', 'καὶ']);
    expect(got.signs).toHaveLength(3);
    expect([...got.derived, ...got.pending].map((w) => w.ref).sort()).toEqual(['Est.1:1#1', 'Est.1:1#2', 'Est.1:2#1']);
  });

  const lam = deriveBook(
    input({
      'Lam.1:1': ['καὶ', 'Βήθ.', 'Κλαίουσα'],
      'Lam.1:2': ['Βήθ.', 'Κλαίουσα', 'ἔκλαυσεν'],
      'Lam.1:3': ['Γίμελ.', 'Μετῳκίσθη'],
      'Lam.1:4': ['Τιαδή.', 'Δίκαιός', 'ἐστιν'],
      'Lam.1:5': ['Ἄιν.', 'Ὁ', 'ὀφθαλμὸς'],
      'Lam.1:6': ['Ῥήχς.', 'Ἴδε'],
      'Lam.1:7': ['Σελλά', 'καὶ', 'Βήθ'],
      'Lam.1:8': ['Ὁ', 'Γίμελ', 'καὶ', 'Θόβελ,', 'Ἡ'],
      'Lam.1:9': ['καὶ', 'βήθ.'],
    }),
    'lam',
  );
  const out = (ref: string): DerivedWord | PendingWord => outOf(lam, ref);
  const ALL = ['N', 'G', 'D', 'A', 'V'].flatMap((c) => ['M', 'F', 'N'].map((g) => `N-${c}S${g}`));

  it('takes the form as the lemma of a capitalised word that opens a clause and ends it, where its ending looks indeclinable: Βήθ. Γίμελ. Τιαδή.', () => {
    for (const [ref, lemma] of [['Lam.1:1#2', 'Βήθ'], ['Lam.1:2#1', 'Βήθ'], ['Lam.1:3#1', 'Γίμελ'], ['Lam.1:4#1', 'Τιαδή']] as const) {
      const w = out(ref);
      expect(isDerived(w), ref).toBe(false);
      expect([...new Set(w.candidates.map((c) => c.lemma))], ref).toEqual([nfc(lemma)]);
      expect(w.candidates.map((c) => c.morph).sort(), ref).toEqual([...ALL].sort());
      expect(w.candidates.every((c) => supportOf(c) === 'form'), ref).toBe(true);
      expect(w.notes, ref).toContain(NOTE_FORM_NAME);
      expect(w.notes, ref).not.toContain(NOTE_NO_CANDIDATE);
    }
  });

  it('reads the letter names Ἄιν. and Ῥήχς. as Βήθ. is (mw-u2w5klk.510), holds out a lower-case word, and a word that opens a clause and does not end it', () => {
    for (const ref of ['Lam.1:5#1', 'Lam.1:6#1']) {
      expect(new Set(out(ref).candidates.map((c) => c.lemma)), ref).toEqual(new Set([nfc(ref === 'Lam.1:5#1' ? 'Ἄιν' : 'Ῥήχς')]));
      expect(out(ref).candidates.every((c) => supportOf(c) === 'form'), ref).toBe(true);
      expect(out(ref).notes, ref).toContain(NOTE_FORM_NAME);
    }
    // the layers hold 'βήθ.' out; the listing reads it from Βήθ, which the text writes with a capital mid-clause (mw-u2w5klk.938), beside
    const layers = [...lam.beforeCheck.derived, ...lam.beforeCheck.pending].find((w) => w.ref === 'Lam.1:9#2')!;
    expect(layers.candidates).toEqual([]);
    expect(layers.notes).toContain(NOTE_NO_CANDIDATE);
    expect(new Set(out('Lam.1:9#2').candidates.map((c) => c.lemma))).toEqual(new Set([nfc('Βήθ')]));
    expect(out('Lam.1:9#2').candidates.every((c) => c.beside === true && c.source === 'form')).toBe(true);
    // Σελλά opens its verse and has no full stop of its own (B8 leaves it); 'Ὁ Γίμελ' is a name inside a clause (B8 takes it); Ἡ ends the verse with no mark and is too short
    expect(out('Lam.1:7#1').candidates.every((c) => c.beside === true && c.source === 'form')).toBe(true);
    expect(out('Lam.1:8#2').candidates).not.toEqual([]);
    expect(out('Lam.1:8#1').candidates).toEqual([]);
    expect(out('Lam.1:8#5').candidates).toEqual([]);
  });
});

// The acrostic's two-letter letter names (story mw-u2w5klk.861): Ἥ (Heh, Lam.1:5#1), Φή (Pe, 1:17#1), Βή (Beth, 3:5#1) end in an accented vowel and are all of their clause, but formNameLemma
// refuses a word of two letters that ends in a vowel (Ὤ, Ἦ), so they had no name candidate: Βή none at all, Ἥ and Φή only the common words' (ὅς, φημί).
describe('the two-letter letter names of the acrostic are names (mw-u2w5klk.861)', () => {
  const row = (ref: string, form: string, strong: string, morph: string, lemma: string): string => `${ref}=NKO\t${form} (x)\tgloss\t${strong}=${morph}\t${lemma}=gloss\tNA28+`;
  const verses: Record<string, string[]> = {
    'Lam.1:1': ['καὶ', 'ἣ', 'ἐστιν', 'φησὶν'],
    'Lam.1:2': ['Ἥ.', 'Κλαίουσα', 'ἔκλαυσεν'],
    'Lam.1:3': ['Φή.', 'Διεπέτασεν'],
    'Lam.1:4': ['Βή.', 'Ἀνῳκοδόμησεν'],
    'Lam.1:5': ['Ὁ', 'Ἥ', 'καὶ', 'Βή', 'καὶ', 'Ὤ.'],
    'Lam.1:6': ['Ὤ.', 'Ἦ.', 'Ἥ'],
  };
  const lines: string[] = [];
  const starts: string[] = [];
  for (const [ref, ws] of Object.entries(verses)) {
    starts.push(`${lines.length + 1}\t${ref}`);
    for (const w of ws) lines.push(`${lines.length + 1}\t${w}`);
  }
  const lam = deriveBook(
    {
      versification: starts.join('\n'),
      words: lines.join('\n'),
      tagnt: [
        row('Mat.1.2#2', 'καὶ', 'G2532', 'CONJ', 'καί'),
        row('Mat.1.3#1', 'ἣ', 'G3739', 'R-NSF', 'ὅς'),
        row('Mat.1.4#1', 'ἐστιν', 'G1510', 'V-PAI-3S', 'εἰμί'),
        row('Mat.1.5#1', 'φησίν', 'G5346', 'V-PAI-3S', 'φημί'),
      ],
      tbesg: [
        'G2532\tG2532 =\tG2532\tκαί\tkai\tG:CONJ\tand\t <b>καί</b>',
        'G3739\tG3739 =\tG3739\tὅς, ἥ, ὅ\the\tG:R\twho\t <b>ὅς</b>',
        'G5346\tG5346 =\tG5346\tφημί\tphemi\tG:V\tsay\t <b>φημί</b>',
      ].join('\n'),
    },
    'lam',
  );
  const names = (ref: string): string[] => [...new Set(outOf(lam, ref).candidates.filter((c) => c.source === 'form').map((c) => c.lemma))];

  it('gives Ἥ, Φή and Βή, each all of its clause, the form as the lemma, beside any common word its letters spell', () => {
    for (const [ref, lemma] of [['Lam.1:2#1', 'Ἥ'], ['Lam.1:3#1', 'Φή'], ['Lam.1:4#1', 'Βή']] as const) {
      expect(names(ref), ref).toEqual([nfc(lemma)]);
      expect(outOf(lam, ref).candidates.filter((c) => c.source === 'form'), ref).toHaveLength(15);
    }
  });

  it('holds out the same words when they do not stand alone, and Ὤ, Ἦ, which are interjections', () => {
    // Ἥ, Βή inside a clause or ending a verse with no mark (not a whole clause), and Ὤ. Ἦ. (not an η with an acute or a grave)
    for (const ref of ['Lam.1:5#2', 'Lam.1:5#4', 'Lam.1:6#3']) expect(names(ref), ref).toEqual([]);
  });
});

describe('a name written with a capital mid-clause is not settled on the common word its letters spell (mw-u2w5klk.25)', async () => {
  const tagntRow = (ref: string, form: string, strong: string, morph: string, lemma: string): string => `${ref}=NKO\t${form} (x)\tgloss\t${strong}=${morph}\t${lemma}=gloss\tNA28+`;
  // the rules the parser learns: -ων for -ς N-GPM (ἰχθύων), -ων for -ος N-GPF (ὁδῶν), -ης for -α N-GSF (γάζης, which layer 1 also has, Acts 8:27)
  const rows = [
    tagntRow('Luk.5.9#9', 'ἰχθύων', 'G2486', 'N-GPM', 'ἰχθύς'),
    tagntRow('Mat.3.3#9', 'ὁδῶν', 'G3598', 'N-GPF', 'ὁδός'),
    tagntRow('Act.8.27#20', 'γάζης', 'G1047', 'N-GSF', 'γάζα'),
    tagntRow('Mat.1.20#05', 'ἰδοὺ', 'G2400', 'INJ', 'ἰδού'),
    tagntRow('Joh.15.9#5', 'ἠγάπηκα', 'G0025', 'V-RAI-1S', 'ἀγαπάω'),
    tagntRow('Mat.5.22#1', 'ἐγὼ', 'G1473', 'P-1NS', 'ἐγώ'),
    tagntRow('Mat.1.2#2', 'καὶ', 'G2532', 'CONJ', 'καί'),
  ];
  const tbesgRows = [
    'G2486\tG2486 =\tG2486\tἰχθύς\tichthus\tG:N-M\tfish\t <b>ἰχθύς</b>',
    'G3598\tG3598 =\tG3598\tὁδός\thodos\tG:N-F\tway\t <b>ὁδός</b>',
    'G4597\tG4597 =\tG4597\tσής\tsēs\tG:N-M\tmoth\t <b>σής</b>',
    'G0285\tG0285 =\tG0285\tἄμμος\tammos\tG:N-F\tsand\t <b>ἄμμος</b>',
    'G1047\tG1047 =\tG1047\tγάζα\tgaza\tG:N-F\ttreasury\t <b>γάζα</b>',
    'G1048\tG1048 =\tG1048\tΓάζα\tGaza\tN:N-F-L\tGaza\t <b>Γάζα</b>, -ης, ἡ',
    'G2400\tG2400 =\tG2400\tἰδού\tidou\tG:INJ\tbehold\t <b>ἰδού</b>',
    'G0025\tG0025 =\tG0025\tἀγαπάω\tagapaō\tG:V\tto love\t <b>ἀγαπάω</b>',
    'G1473\tG1473 =\tG1473\tἐγώ\tegō\tG:P-1\tI\t <b>ἐγώ</b>',
    'G2532\tG2532 =\tG2532\tκαί\tkai\tG:CONJ\tand\t <b>καί</b>',
  ];
  // Swete's own verses: Sihon (Num 21:21) and Ammon (Num 21:24), names the New Testament lacks that the parser read as σής and ἄμμος; Gaza (Deu 2:23), whose
  // form the New Testament has as the treasury; and the capitals that are no name: what someone says (Gen 1:29, Jdg 16:15), a verse's first word (Exo 20:2), the word after a full stop (Num 21:24)
  const verses: Array<[string, string[]]> = [
    ['Num.21:21', ['ἀπέστειλεν', 'Μωυσῆς', 'πρέσβεις', 'πρὸς', 'Σηὼν', 'βασιλέα', 'Ἀμορραίων']],
    ['Num.21:24', ['ὅτι', 'Ἰαζὴρ', 'ὅρια', 'υἱῶν', 'Ἀμμών', 'ἐστιν.', 'Ἐγὼ', 'Κύριος']],
    ['Deu.2:23', ['κατοικοῦντες', 'ἐν', 'Ἁσηδὼθ', 'ἕως', 'Γάζης,', 'καὶ']],
    ['Exo.20:2', ['Ἐγώ', 'εἰμι', 'Κύριος']],
    ['Gen.1:29', ['καὶ', 'εἶπεν', 'ὁ', 'θεός', 'Ἰδοὺ', 'δέδωκα', 'ὑμῖν']],
    ['Gen.1:31', ['καὶ', 'ἰδοὺ', 'καλὰ', 'λίαν.']],
    ['Jdg.16:15', ['Πῶς', 'λέγεις', 'Ἠγάπηκά', 'σε,']],
  ];
  const versification: string[] = [];
  const lines: string[] = [];
  for (const [verse, words] of verses) {
    versification.push(`${lines.length + 1}\t${verse}`);
    for (const w of words) lines.push(`${lines.length + 1}\t${w}`);
  }
  const input: DeriveInput = { versification: versification.join('\n'), words: lines.join('\n'), tagnt: [rows.join('\n')], tbesg: tbesgRows.join('\n') };
  const trained = train(input);
  const results = new Map(['num', 'deu', 'exo', 'gen', 'jdg'].map((book) => [book, deriveBook(input, book, undefined, trained)]));
  const at = (verse: string, display: string): { ref: string; out: DerivedWord | PendingWord } => {
    const result = results.get(verse.split('.')[0].toLowerCase())!;
    const word = result.words.find((w) => w.verse === verse && nfc(w.display) === nfc(display));
    if (!word) throw new Error(`no word ${display} in ${verse}`);
    return { ref: word.ref, out: outOf(result, word.ref) };
  };
  const ALL = ['N', 'G', 'D', 'A', 'V'].flatMap((c) => ['M', 'F', 'N'].map((g) => `N-${c}S${g}`));

  it('leaves Σηών and Ἀμμών (Num 21:21, 21:24) pending with their form as a name beside the parser’s σής and ἄμμος: Swete never writes them in lower case and they end as a Hebrew name does', () => {
    for (const [verse, display, lemma, common, morph] of [
      ['Num.21:21', 'Σηὼν', 'Σηών', 'σής', 'N-GPM'],
      ['Num.21:24', 'Ἀμμών', 'Ἀμμών', 'ἄμμος', 'N-GPF'],
    ] as const) {
      const { out } = at(verse, display);
      expect(isDerived(out), display).toBe(false);
      expect(has(out.candidates, common, morph), display).toBe(true);
      expect(out.candidates.filter((c) => c.lemma === lemma).map((c) => c.morph).sort(), display).toEqual([...ALL].sort());
      expect(out.candidates.filter((c) => c.lemma === lemma).every((c) => supportOf(c) === 'form'), display).toBe(true);
      expect(out.notes, display).toContain(NOTE_CAPITAL_NAME);
      expect(out.notes, display).toContain(NOTE_NOT_IN_NT);
    }
  });

  it('leaves Γάζης (Deu 2:23) pending with TBESG’s Γάζα from the parser beside layer 1’s γάζα, the treasury of Acts 8:27', () => {
    const { out } = at('Deu.2:23', 'Γάζης,');
    expect(isDerived(out)).toBe(false);
    expect(has(out.candidates, 'γάζα', 'N-GSF')).toBe(true);
    expect(has(out.candidates, 'Γάζα', 'N-GSF')).toBe(true);
    expect(out.candidates.some((c) => c.lemma === 'Γάζα' && c.source === undefined && c.support > 0)).toBe(true);
    expect(out.notes).toContain(NOTE_CAPITAL_NAME);
  });

  it('keeps a common word that is capitalised because it opens what someone says, a verse or a sentence: Ἰδοὺ, Ἠγάπηκά σε, Ἐγώ, Ἐγὼ after a full stop', () => {
    for (const [verse, display, lemma, morph, layer] of [
      ['Gen.1:29', 'Ἰδοὺ', 'ἰδού', 'INJ', 1],
      ['Jdg.16:15', 'Ἠγάπηκά', 'ἀγαπάω', 'V-RAI-1S', 1],
      ['Exo.20:2', 'Ἐγώ', 'ἐγώ', 'P-1NS', 1],
      ['Num.21:24', 'Ἐγὼ', 'ἐγώ', 'P-1NS', 1],
    ] as const) {
      const { out } = at(verse, display);
      expect(isDerived(out), display).toBe(true);
      if (!isDerived(out)) continue;
      expect([out.lemma, out.morph, out.layer], display).toEqual([lemma, morph, layer]);
      expect(out.notes, display).not.toContain(NOTE_CAPITAL_NAME);
      expect(out.candidates.every((c) => !isCapital(c.lemma)), display).toBe(true);
    }
  });

  it('keeps the real chapter’s openings: ΕΝ (Gen 1:1), Γενηθήτω (Gen 1:3, what God says) and Ἰδοὺ (Gen 1:29) are layer 1’s common words', async () => {
    const gen = await run(GEN_1, ['--book', 'gen']);
    for (const [display, lemma] of [
      ['ΕΝ', 'ἐν'],
      ['Γενηθήτω', 'γίνομαι'],
      ['Ἰδοὺ', 'ἰδού'],
    ] as const) {
      const { out } = wordOf(gen, display);
      expect(isDerived(out) && out.lemma, display).toBe(lemma);
      expect(isDerived(out) && out.layer, display).toBe(1);
    }
  });
});

describe("the cases a preposition governs, learned from TAGNT's next word (mw-u2w5klk.27)", () => {
  /** One verse of TAGNT rows: 'form lemma MORPH' each, in order, NA28 words. */
  let verseNo = 0;
  const verse = (...words: string[]): TagntRow[] => {
    verseNo++;
    return words.map((w, i) => {
      const [form, lemma, morph] = w.split(' ');
      return { book: 'Tst', chapter: 1, verse: verseNo, word: i + 1, editions: 'NKO', form, lemma, morph, name: false };
    });
  };
  const times = (n: number, ...words: string[]): TagntRow[] => Array.from({ length: n }, () => verse(...words)).flat();

  it('reads the case of every declined code TAGNT writes, and none of a word without one', () => {
    expect(['N-DSF', 'T-GPM', 'A-ASN-C', 'P-1GS', 'P-2DP', 'P-ASM', 'F-3GSM', 'S-1SDSM', 'R-NSN', 'V-PAP-NSM', 'V-2AAP-GPF'].map(caseOf)).toEqual(['D', 'G', 'A', 'G', 'D', 'A', 'G', 'D', 'N', 'N', 'G']);
    expect(['PREP', 'ADV', 'CONJ', 'V-PAN', 'V-AAI-3S', 'A-NUI', 'N-PRI'].map(caseOf)).toEqual([undefined, undefined, undefined, undefined, undefined, undefined, undefined]);
  });

  it('takes each case the word after the preposition shows often enough, never the nominative or vocative', () => {
    const rows = [
      ...times(500, 'ἐν ἐν PREP', 'ῥινί ῥίς N-DSF'),
      ...times(2, 'ἐν ἐν PREP', 'ἀρχῆς ἀρχή N-GSF'),
      ...times(10, 'ἐπὶ ἐπί PREP', 'τῆς ὁ T-GSF'),
      ...times(10, 'ἐπὶ ἐπί PREP', 'τὴν ὁ T-ASF'),
      ...times(5, 'ἐπὶ ἐπί PREP', 'αὐτῷ αὐτός P-DSM'),
      ...times(10, 'ἐπὶ ἐπί PREP', 'δὲ δέ CONJ'),
    ];
    const cases = prepositionCases(rows);
    // ἐν's two genitives are under GOVERN_MIN_SHARE of its words, and ἐπί's datives over it
    expect(2 / 502).toBeLessThan(GOVERN_MIN_SHARE);
    expect(cases.get('ἐν')).toEqual(['D']);
    expect(cases.get('ἐπί')).toEqual(['G', 'D', 'A']);
    // a case seen once is a slip of tagging, however few words the preposition has
    expect(prepositionCases([...times(30, 'σὺν σύν PREP', 'αὐτῷ αὐτός P-DSM'), ...verse('σὺν σύν PREP', 'αὐτὸν αὐτός P-ASM')]).get('σύν')).toEqual(['D']);
  });

  it('checks no preposition with too few words after it, or too many nominatives (ἕως ἡμέρα ἐστίν, John 9:4: a conjunction there)', () => {
    const rows = [
      ...times(GOVERN_MIN_WORDS - 1, 'σὺν σύν PREP', 'αὐτῷ αὐτός P-DSM'),
      ...times(40, 'ἕως ἕως PREP', 'τοῦ ὁ T-GSM'),
      ...times(2, 'ἕως ἕως PREP', 'ἡμέρα ἡμέρα N-NSF'),
      ...times(150, 'ἀπὸ ἀπό PREP', 'τοῦ ὁ T-GSM'),
      ...verse('ἀπὸ ἀπό PREP', 'ὁ ὁ T-NSM'),
    ];
    const cases = prepositionCases(rows);
    expect(cases.has('σύν')).toBe(false);
    expect(2 / 42).toBeGreaterThan(GOVERN_MAX_NOMINATIVE);
    expect(cases.has('ἕως')).toBe(false);
    // Rev 1:4's ἀπὸ ὁ ὢν is one in 151
    expect(cases.get('ἀπό')).toEqual(['G']);
  });

  it('reads the next word in TAGNT’s order of NA28 words only, and never across verses', () => {
    const rows = [...times(25, 'ἐκ ἐκ PREP', 'τοῦ ὁ T-GSM'), ...verse('λέγει λέγω V-PAI-3S', 'ἐκ ἐκ PREP'), ...verse('ὁ ὁ T-NSM', 'θεὸς θεός N-NSM')];
    const odd = verse('ἐκ ἐκ PREP', 'καὶ καί CONJ', 'ὁ ὁ T-NSM');
    odd[2] = { ...odd[2], editions: 'k' };
    expect(prepositionCases([...rows, ...odd, ...times(3, 'ἐκ ἐκ PREP', 'οἱ ὁ T-NPM').map((r) => ({ ...r, editions: 'K' }))]).get('ἐκ')).toEqual(['G']);
  });

  it('is learned with the parser, from the rows it is trained on (the fixture slice, cut word by word, has no preposition with enough words after it)', () => {
    expect(trainParser(times(GOVERN_MIN_WORDS, 'ἐν ἐν PREP', 'ἀρχῇ ἀρχή N-DSF'), readTbesg(tbesg)).governs.get('ἐν')).toEqual(['D']);
    expect(trainParser(readTagnt(tagnt), readTbesg(tbesg)).governs.size).toBe(0);
  });
});

describe('a lone candidate on thin support is not settled (mw-u2w5klk.28)', async () => {
  const tagntRow = (ref: string, form: string, strong: string, morph: string, lemma: string): string => `${ref}=NKO\t${form} (x)\tgloss\t${strong}=${morph}\t${lemma}=gloss\tNA28+`;
  // the rules as the pinned TAGNT teaches them: -ονος for -ων A-GSF-C from one comparative (χείρονος, Heb 10:29), and -ι for -ω V-IAI-3S, augment
  // undone, from the imperfects of verbs in -εω, whose stems all end in ε (ἐποίει); ἄφρων's own forms and πᾶς's, from which analogy would read ἄφρονος
  const rows = [
    tagntRow('Heb.10.29#2', 'χείρονος', 'G5501', 'A-GSF-C', 'χείρων'),
    tagntRow('2Co.11.16#9', 'ἄφρονα', 'G0878', 'A-ASM', 'ἄφρων'),
    tagntRow('Luk.11.40#1', 'ἄφρονες', 'G0878', 'A-VPM', 'ἄφρων'),
    tagntRow('Mrk.12.44#4', 'πάντα', 'G3956', 'A-ASM', 'πᾶς'),
    tagntRow('Mat.13.19#1', 'παντὸς', 'G3956', 'A-GSM', 'πᾶς'),
    tagntRow('Mrk.6.20#14', 'ἐποίει', 'G4160', 'V-IAI-3S', 'ποιέω'),
    tagntRow('Mrk.2.2#20', 'ἐλάλει', 'G2980', 'V-IAI-3S', 'λαλέω'),
    tagntRow('Mrk.12.41#9', 'ἐθεώρει', 'G2334', 'V-IAI-3S', 'θεωρέω'),
    tagntRow('Mrk.14.11#9', 'ἐζήτει', 'G2212', 'V-IAI-3S', 'ζητέω'),
    tagntRow('Mat.1.1#5', 'τοῦ', 'G3588', 'T-GSM', 'ὁ'),
    tagntRow('Mat.2.13#5', 'τοῦ', 'G3588', 'T-GSN', 'ὁ'),
  ];
  const tbesgRows = [
    'G5501\tG5501 =\tG5501\tχείρων\tcheirōn\tG:A\tworse',
    'G0878\tG0878 =\tG0878\tἄφρων\taphrōn\tG:A\tfoolish',
    'G3956\tG3956 =\tG3956\tπᾶς\tpas\tG:A\tall',
    'G4160\tG4160 =\tG4160\tποιέω\tpoieō\tG:V\tto do',
    'G2980\tG2980 =\tG2980\tλαλέω\tlaleō\tG:V\tto speak',
    'G2334\tG2334 =\tG2334\tθεωρέω\ttheōreō\tG:V\tto watch',
    'G2212\tG2212 =\tG2212\tζητέω\tzēteō\tG:V\tto seek',
    'G5368\tG5368 =\tG5368\tφιλέω\tphileō\tG:V\tto love',
    'G1821\tG1821G =\tG1821G\tἐξαρτάω\texartaō\tG:V\tto hang',
    'G1808\tG1808 =\tG1808\tἐξαίρω\texairō\tG:V\tto remove',
    'G3588\tG3588 =\tG3588\tὁ\tho\tG:T\tthe',
  ];
  // Swete's verses: 'there is no memory of the wise with the fool' (Ecc 2:16), 'it is all over, he has been removed' (Nah 2:1), and an imperfect of a verb in -εω (Gen 37:4)
  const verses: Array<[string, string[]]> = [
    ['Ecc.2:16', ['ὅτι', 'οὐκ', 'ἔστιν', 'μνήμη', 'τοῦ', 'σοφοῦ', 'μετὰ', 'τοῦ', 'ἄφρονος', 'εἰς', 'αἰῶνα']],
    ['Nah.2:1', ['Συντετέλεσται,', 'ἐξῆρται.']],
    ['Gen.37:4', ['ὁ', 'πατὴρ', 'αὐτὸν', 'ἐφίλει']],
  ];
  const versification: string[] = [];
  const lines: string[] = [];
  for (const [verse, words] of verses) {
    versification.push(`${lines.length + 1}\t${verse}`);
    for (const w of words) lines.push(`${lines.length + 1}\t${w}`);
  }
  const input: DeriveInput = { versification: versification.join('\n'), words: lines.join('\n'), tagnt: [rows.join('\n')], tbesg: tbesgRows.join('\n') };
  const trained = train(input);
  const results = new Map(['ecc', 'nah', 'gen'].map((book) => [book, deriveBook(input, book, undefined, trained)]));
  const at = (ref: string): DerivedWord | PendingWord => outOf(results.get(ref.split('.')[0].toLowerCase())!, ref);

  it('leaves ἄφρονος (Ecc 2:16) pending, not A-GSF-C: its one candidate, a comparative’s ending seen on one lemma, is thin; the model reads the masculine', () => {
    const [only, ...more] = parse('ἄφρονος', trained.parser);
    expect(more).toEqual([]);
    expect([only.lemma, only.morph, only.support, only.stemSupport]).toEqual(['ἄφρων', 'A-GSF-C', 1, 1]);
    const w = at('Ecc.2:16#9');
    expect(isDerived(w)).toBe(false);
    expect(w.notes).toContain(NOTE_THIN);
    // analogy's reading is offered beside it (mw-u2w5klk.31), marked for the check to leave alone; the rules' candidate stays first; the listing adds the other genders the ending -ονος has (mw-u2w5klk.485),
    // and those of the candidate's own degree (mw-u2w5klk.631: A-GSM-C, A-GSN-C beside A-GSF-C)
    expect(w.candidates.map((c) => `${c.lemma} ${c.morph}${c.beside ? '+' : ''}`)).toEqual(['ἄφρων A-GSF-C', 'ἄφρων A-GSM+', 'ἄφρων A-GSM-C+', 'ἄφρων A-GSN-C+', 'ἄφρων A-GSF+', 'ἄφρων A-GSN+']);
    expect(w.notes).toContain(NOTE_BESIDE);
    // its article is masculine or neuter: left pending, and no break is counted, for nothing settled stands beside it
    expect(isDerived(at('Ecc.2:16#8'))).toBe(false);
    expect(results.get('ecc')!.agreement.breaks).toBe(0);
  });

  it('leaves ἐξῆρται (Nah 2:1) pending, not ἐξαρτάω V-IAI-3S: the rule has lemmas enough, but none with a stem in -α', () => {
    const [only, ...more] = parse('ἐξῆρται', trained.parser);
    expect(more).toEqual([]);
    expect([only.lemma, only.morph, only.support, only.stemSupport]).toEqual(['ἐξαρτάω', 'V-IAI-3S', 4, 0]);
    expect(only.support).toBeGreaterThanOrEqual(LONE_MIN_STEM_SUPPORT);
    const w = at('Nah.2:1#2');
    expect(isDerived(w)).toBe(false);
    expect(w.notes).toContain(NOTE_THIN);
  });

  it('settles a lone candidate whose rule the New Testament shows on stems that end as its own does (ἐφίλει, Gen 37:4)', () => {
    const w = at('Gen.37:4#4');
    expect(isDerived(w) && [w.lemma, w.morph, w.layer]).toEqual(['φιλέω', 'V-IAI-3S', 2]);
    expect((w.candidates[0] as Candidate).stemSupport).toBe(4);
    expect(w.notes).not.toContain(NOTE_THIN);
  });

  it('takes a lone candidate only at LONE_MIN_STEM_SUPPORT lemmas whose stem ends as its own; analogy’s, which has no stem, as before', () => {
    const one = (stemSupport?: number): Candidate[] => [{ lemma: 'l', morph: 'X', support: 40, share: 1, via: [], ...(stemSupport === undefined ? {} : { stemSupport }) }];
    expect(settleParsed(one(LONE_MIN_STEM_SUPPORT - 1))).toBeUndefined();
    expect(isThinLone(one(LONE_MIN_STEM_SUPPORT - 1))).toBe(true);
    expect(settleParsed(one(LONE_MIN_STEM_SUPPORT))?.confidence).toBe(0.75);
    expect(isThinLone(one(LONE_MIN_STEM_SUPPORT))).toBe(false);
    expect(settleParsed(one())?.confidence).toBe(0.75);
    expect(isThinLone(one())).toBe(false);
  });

  // analogy's readings beside it (mw-u2w5klk.31)
  const cand = (lemma: string, morph: string, more: Partial<Candidate> = {}): Candidate => ({ lemma, morph, support: 1, share: 1, via: [], ...more });

  it('does not count a reading beside a candidate: isThinLone reads the rules’ or analogy’s candidates alone', () => {
    const lone = cand('l', 'V-AAM-2S', { stemSupport: LONE_MIN_STEM_SUPPORT - 1 });
    expect(isThinLone([lone, cand('l', 'V-PAP-ASN', { analogy: true, beside: true })])).toBe(true);
    expect(isThinLone([cand('l', 'X', { stemSupport: LONE_MIN_STEM_SUPPORT }), cand('l', 'Y', { analogy: true, beside: true })])).toBe(false);
    // two candidates of its own are weighed as before
    expect(isThinLone([lone, cand('l', 'Z', { stemSupport: 0 }), cand('l', 'Y', { analogy: true, beside: true })])).toBe(false);
  });

  it('puts analogy’s readings after the rules’ one, each once, marked beside, with the note; settles nothing the thin rule did not settle', () => {
    const w = at('Ecc.2:16#9');
    expect(isDerived(w)).toBe(false);
    const [rule, ...beside] = w.candidates;
    expect(rule.morph).toBe('A-GSF-C');
    expect(rule.beside).toBeUndefined();
    expect(beside.length).toBeGreaterThan(0);
    // analogy's readings are the ones that are not the ending's other genders (mw-u2w5klk.485)
    expect(beside.filter((c) => c.via?.[0] !== VIA_ADJECTIVE_ENDING).every((c) => c.beside === true && c.analogy === true)).toBe(true);
    expect(new Set(w.candidates.map((c) => `${c.lemma}|${c.morph}`)).size).toBe(w.candidates.length);
    // a word whose rule has stems enough (ἐφίλει) is settled as before, with no reading beside it
    const settled = at('Gen.37:4#4');
    expect(isDerived(settled)).toBe(true);
    expect(settled.candidates.some((c) => c.beside)).toBe(false);
    // and the check settled none of the beside readings: no word of the verse is settled on one
    expect(results.get('ecc')!.derived.every((d) => d.candidates.filter((c) => c.beside).length === 0)).toBe(true);
  });
});

describe("analogy's lone candidate on thin support is not settled (mw-u2w5klk.30)", () => {
  // The New Testament's own case: ἐφάγετε (Jhn 6:26, φαγεῖν V-AAI-2P) reads by analogy from ἔφαγεν (V-AAI-3S): -ν beside -τε, and the only pair of forms of one lemma
  // that shows that ending pair says V-FAI-2P (the measure, `npm run lxx:lone-support`: analogy's lone candidate on a support of 1 is right 73.3% of the time). The pair
  // is made of `n` lemmas here, each with an aorist in -εν and a form in -ετε, so n is the support. The lexicon holds no verb: the ending rules find nothing, as for the 700 such words.
  const tagntRow = (ref: string, form: string, strong: string, morph: string, lemma: string): string => `${ref}=NKO\t${form} (x)\tgloss\t${strong}=${morph}\t${lemma}=gloss\tNA28+`;
  const PAIR_LEMMAS = [['κρίνω', 'ἔκρινεν', 'ἔκρινετε'], ['κωλύω', 'ἐκώλυεν', 'ἐκώλυετε'], ['βάλλω', 'ἔβαλλεν', 'ἔβαλλετε'], ['πέμπω', 'ἔπεμπεν', 'ἔπεμπετε'], ['γράφω', 'ἔγραφεν', 'ἔγραφετε']];
  const world = (pairs: number): { input: DeriveInput; result: BookResult } => {
    const rows = [tagntRow('Jhn.6.5#1', 'ἔφαγεν', 'G5315', 'V-AAI-3S', 'φαγεῖν'), tagntRow('Mat.1.1#5', 'τοῦ', 'G3588', 'T-GSM', 'ὁ')];
    PAIR_LEMMAS.slice(0, pairs).forEach(([lemma, a, b], i) => rows.push(tagntRow(`Mrk.1.${i}#1`, a, `G${4000 + i}`, 'V-AAI-3S', lemma), tagntRow(`Mrk.1.${i}#2`, b, `G${4000 + i}`, 'V-FAI-2P', lemma)));
    const input: DeriveInput = {
      versification: '1\tJhn.6:26',
      words: '1\tἐφάγετε',
      tagnt: [rows.join('\n')],
      tbesg: 'G3588\tG3588 =\tG3588\tὁ\tho\tG:T\tthe',
    };
    return { input, result: deriveBook(input, 'jhn', undefined, train(input)) };
  };

  it('leaves ἐφάγετε pending with its one candidate when one pair of forms shows the ending pair: a support of 1 is thin', () => {
    const { input, result } = world(1);
    const parser = train(input).parser;
    expect(parse('ἐφάγετε', parser)).toEqual([]);
    const [only, ...more] = byAnalogy('ἐφάγετε', parser);
    expect(more).toEqual([]);
    expect([only.lemma, only.morph, only.support]).toEqual(['φαγεῖν', 'V-FAI-2P', 1]);
    expect(only.support).toBeLessThan(LONE_MIN_ANALOGY_SUPPORT);
    const w = outOf(result, 'Jhn.6:26#1');
    expect(isDerived(w)).toBe(false);
    expect(w.notes).toEqual(expect.arrayContaining([NOTE_ANALOGY, NOTE_THIN]));
    expect(w.candidates.map((c) => `${c.lemma} ${c.morph}`)).toEqual(['φαγεῖν V-FAI-2P']);
  });

  it('settles the same word in layer 2 once LONE_MIN_ANALOGY_SUPPORT pairs of forms show the ending pair', () => {
    const { result } = world(LONE_MIN_ANALOGY_SUPPORT);
    const w = outOf(result, 'Jhn.6:26#1');
    expect(isDerived(w) && [w.lemma, w.morph, w.layer, w.confidence]).toEqual(['φαγεῖν', 'V-FAI-2P', 2, 0.75]);
    expect(w.notes).not.toContain(NOTE_THIN);
    expect(outOf(world(LONE_MIN_ANALOGY_SUPPORT - 1).result, 'Jhn.6:26#1').notes).toContain(NOTE_THIN);
  });

  it('takes analogy’s lone candidate only at LONE_MIN_ANALOGY_SUPPORT pairs; several candidates, or a rule’s candidate, are weighed as before', () => {
    const one = (support: number, more: Partial<Candidate> = { analogy: true }): Candidate[] => [{ lemma: 'l', morph: 'X', support, share: 1, via: [], ...more }];
    expect(isThinLone(one(LONE_MIN_ANALOGY_SUPPORT - 1))).toBe(true);
    expect(settleParsed(one(LONE_MIN_ANALOGY_SUPPORT - 1))).toBeUndefined();
    expect(isThinLone(one(LONE_MIN_ANALOGY_SUPPORT))).toBe(false);
    expect(settleParsed(one(LONE_MIN_ANALOGY_SUPPORT))?.confidence).toBe(0.75);
    // a rule's candidate is read by its stem support, whatever its support: 1 pair of forms is thin only for analogy
    expect(isThinLone(one(1, { stemSupport: LONE_MIN_STEM_SUPPORT }))).toBe(false);
    expect(isThinLone(one(40, { stemSupport: LONE_MIN_STEM_SUPPORT - 1 }))).toBe(true);
    // the 90% rule is not this story's: two analogy candidates, one with 9 of 10 pairs, still settle
    const two: Candidate[] = [
      { lemma: 'a', morph: 'X', support: 9, share: 0.9, via: [], analogy: true },
      { lemma: 'b', morph: 'X', support: 1, share: 0.1, via: [], analogy: true },
    ];
    expect(isThinLone(two)).toBe(false);
    expect(settleParsed(two)?.analysis.lemma).toBe('a');
  });
});

// A middle deponent is listed under its dictionary lemma (story mw-u2w5klk.372): TAGNT writes ἐπορεύθη, πορεύονται and the rest under πορεύω (G4198, 153 words)
// and TBESG's headword is πορεύω too, though the verb is only ever πορεύομαι (middle and passive); the same for its compounds, which TAGNT lemmatises -ω while
// it writes παραπορεύομαι, συμπορεύομαι with the ending the verb has. Jos.24:17#25 ἐπορεύθημεν was listed under πορεύω.
describe('a middle deponent is listed under its dictionary lemma (mw-u2w5klk.372)', () => {
  let verseNo = 100;
  const verse = (...words: string[]): TagntRow[] => {
    verseNo++;
    return words.map((w, i) => {
      const [form, lemma, morph] = w.split(' ');
      return { book: 'Tst', chapter: 1, verse: verseNo, word: i + 1, editions: 'NKO', form, lemma, morph, name: false };
    });
  };
  const rows = [
    ...verse('ἐπορεύθη πορεύω V-AOI-3S', 'ἐπορεύθησαν πορεύω V-AOI-3P', 'ἐκπορεύονται ἐκπορεύω V-PNI-3P', 'εἰσπορεύεται εἰσπορεύω V-PNI-3S'),
    ...verse('ἐγενήθημεν γίνομαι V-AOI-1P', 'ἐφοβήθημεν φοβέομαι V-AOI-1P', 'ἐφοβήθη φοβέομαι V-AOI-3S'),
    ...verse('παραπορεύονται παραπορεύομαι V-PNI-3P', 'ἀκούει ἀκούω V-PAI-3S', 'πιστεύει πιστεύω V-PAI-3S'),
  ];
  const lexicon = readTbesg(
    [
      'G4198\tG4198 =\tG4198\tπορεύω\tporeuō\tG:V\tto travel',
      'G1607\tG1607 =\tG1607\tἐκπορεύω\tekporeuō\tG:V\tto go out',
      'G1531\tG1531 =\tG1531\tεἰσπορεύω\teisporeuō\tG:V\tto go in',
      'G1096\tG1096 =\tG1096\tγίνομαι\tginomai\tG:V\tto become',
      'G5399\tG5399 =\tG5399\tφοβέομαι\tphobeomai\tG:V\tto fear',
      'G0191\tG0191 =\tG0191\tἀκούω\takouō\tG:V\tto hear',
      'G4100\tG4100 =\tG4100\tπιστεύω\tpisteuō\tG:V\tto believe',
    ].join('\n'),
  );

  it('proposes πορεύομαι, not πορεύω, for a form the New Testament lacks (Jos.24:17#25 ἐπορεύθημεν)', () => {
    const parser = trainParser(rows, lexicon);
    // as Jos.24:17#25 is listed (a sibling form in the New Testament, analogy), then as the ending rules would read it
    const lemmas = [...parse('ἐπορεύθημεν', parser), ...byAnalogy('ἐπορεύθημεν', parser)].map((c) => c.lemma);
    expect(lemmas.length).toBeGreaterThan(0);
    expect(lemmas).toContain('πορεύομαι');
    expect(lemmas).not.toContain('πορεύω');
  });

  it('names the deponents by their dictionary lemma, the compounds as well, and leaves an active -εύω verb alone', () => {
    expect(['πορεύω', 'ἐκπορεύω', 'εἰσπορεύω', 'διαπορεύω', 'προπορεύω'].map(dictionaryLemma)).toEqual(['πορεύομαι', 'ἐκπορεύομαι', 'εἰσπορεύομαι', 'διαπορεύομαι', 'προπορεύομαι']);
    expect(['πιστεύω', 'ἀκούω', 'παραπορεύομαι', 'γίνομαι'].map(dictionaryLemma)).toEqual(['πιστεύω', 'ἀκούω', 'παραπορεύομαι', 'γίνομαι']);
  });

  it('has the lexicon and the New Testament rows agree on it, so the parsing fits and layer 1 reads the same lemma', () => {
    const parser = trainParser(rows, lexicon);
    expect(parser.lexicon.get('πορευομαι')?.map((e) => e.lemma)).toEqual(['πορεύομαι']);
    expect(parser.lexicon.has('πορευω')).toBe(false);
    expect(parser.ntPos.has('πορεύομαι')).toBe(true);
    expect(dictionaryRows(rows).filter((r) => r.form === 'ἐπορεύθη').map((r) => r.lemma)).toEqual(['πορεύομαι']);
  });

  it('still reads a choice file that wrote the old lemma (sameLemma)', () => {
    expect(sameLemma('πορεύω', 'πορεύομαι')).toBe(true);
    expect(sameLemma('εἰσπορεύω', 'εἰσπορεύομαι')).toBe(true);
    expect(sameLemma('πιστεύω', 'πορεύομαι')).toBe(false);
  });
});

// The readings a model story's word was owed and the listing did not offer (story mw-u2w5klk.380, a fold of .358, .366, .369, .373, .375, .382, .399, .400): each is a reading the
// form really has, added beside the candidates by completeReadings (scripts/lxx/complete.ts), so no word is settled or unsettled by it. The lexicon is TBESG's rows as the real file writes them.
describe('the listing offers the reading the form has: neuter plural nominative, indeclinable noun, -ον neuter, two-ending adjective, perfect participle, names (mw-u2w5klk.380)', () => {
  const row = (n: number, lemma: string, pos: string, description = ''): string => `G${8800 + n}\tG${8800 + n} =\tG${8800 + n}\t${lemma}\tx\t${pos}\tgloss\t${description}`;
  const lexicon = readTbesg(
    [
      ['ἰσχυρός', 'G:A', '<b>ἰσχυρός</b>, -ά, -όν'], ['κατακαλύπτω', 'G:V'], ['καλύπτω', 'G:V'], ['μάννα', 'H:N'], ['κεφάλαιος', 'G:N-N'], ['θαρσείς', ''], ['θαρσέω', 'G:V'],
      ['φεύγω', 'G:V'], ['ἀκάθαρτος', 'G:A', '<b>ἀκάθαρτος</b>, -ον <BR /> (ἀ- neg., καθαίρω)'], ['παροξύνω', 'G:V'], ['ἐγκαταλείπω', 'G:V'], ['ἐπιμαρτύρομαι', 'G:V'],
      ['ἔλεος', 'G:N-N'], ['ἀποφεύγω', 'G:V'], ['τεσσαρακοστός', 'G:A'],
    ]
      .map(([l, p, d], i) => row(i, l, p, d))
      .join('\n'),
  );
  const parser = { lexicon, ntPos: new Map<string, Set<string>>() };
  const cand = (lemma: string, morph: string, extra: Partial<WordCandidate> = {}): WordCandidate => ({ lemma: nfc(lemma), morph, support: 1, share: 1, via: ['rule: an ending'], ...extra });
  const listed = (form: string, candidates: WordCandidate[], extra?: Parameters<typeof completeReadings>[4]): string[] => {
    const word: PendingWord = { ref: 'x', candidates, notes: candidates.length ? ['not in the New Testament: for the parser'] : [NOTE_NO_CANDIDATE] };
    return completeReadings([word], () => nfc(form), undefined, parser, extra)[0].candidates.map((c) => `${c.lemma} ${c.morph}`);
  };

  it('offers the neuter plural nominative (and its vocative) beside an accusative alone: ἰσχυρά (Joe.2:11#18, Dan.11:37#26)', () => {
    const got = listed('ἰσχυρά', [cand('ἰσχυρός', 'A-APN'), cand('ἰσχυρός', 'A-NSF'), cand('ἰσχυρός', 'A-VSF')]);
    expect(got).toContain(nfc('ἰσχυρός A-NPN'));
    expect(got).toContain(nfc('ἰσχυρός A-VPN'));
    expect(listed('ἔργα', [cand('ἔργον', 'N-APN')])).toContain(nfc('ἔργον N-NPN'));
  });

  // story mw-u2w5klk.811 (folded into .845): the rules' lemma of a form that is its own stem has no breathing, so a breathed form in -υς was never the πέλεκυς case
  it('offers the masculine and the feminine nominative beside the rules\' neuter for a breathed form in -υς (ὀφρύς)', () => {
    const got = listed('ὀφρύς', [cand('οφρύς', 'N-ASN', { via: ['rule: οφρυσ- as οφρυσ- (233 lemmas)'] }), cand('οφρύς', 'N-NSN', { via: ['rule: οφρυσ- as οφρυσ- (165 lemmas)'] })]);
    expect(got).toContain(nfc('οφρύς N-NSM'));
    expect(got).toContain(nfc('οφρύς N-NSF'));
  });

  it('does not offer it twice, or for a masculine or feminine accusative plural', () => {
    expect(listed('ἰσχυρά', [cand('ἰσχυρός', 'A-APN'), cand('ἰσχυρός', 'A-NPN')]).filter((c) => c.endsWith('A-NPN'))).toHaveLength(1);
    expect(listed('ἰσχυρούς', [cand('ἰσχυρός', 'A-APM')])).not.toContain(nfc('ἰσχυρός A-NPM'));
  });

  it('reads a perfect middle or passive participle of a verb TBESG has when the rules offer none: κατακεκαλυμμένα (Dan.12:9#7)', () => {
    const got = listed('κατακεκαλυμμένα', []);
    for (const code of ['V-RPP-NPN', 'V-RMP-NPN', 'V-RPP-APN', 'V-RMP-APN']) expect(got).toContain(nfc(`κατακαλύπτω ${code}`));
    expect(listed('κεκαλυμμένος', [])).toContain(nfc('καλύπτω V-RPP-NSM'));
    expect(listed('κατακεκαλυμμένα', [cand('κατακαλύπτω', 'V-RMP-APN', { source: 'morpheus' })])).toContain(nfc('κατακαλύπτω V-RPP-NPN'));
  });

  it('gives an indeclinable noun the cases it lacks: μάννα (Jos.5:12#7) has N-ASN and N-GSN, so also N-NSN, N-DSN, N-VSN', () => {
    const got = listed('μάννα', [cand('μάννα', 'N-ASN', { support: 4 }), cand('μάννα', 'N-GSN')]);
    for (const code of ['N-NSN', 'N-DSN', 'N-VSN']) expect(got).toContain(nfc(`μάννα ${code}`));
    // a declined noun whose lemma is its form (one case alone, or the nominative and accusative of a neuter) is not made indeclinable
    expect(listed('ὄνομα', [cand('ὄνομα', 'N-NSN'), cand('ὄνομα', 'N-ASN')])).not.toContain(nfc('ὄνομα N-GSN'));
  });

  it('gives an indeclinable noun the plural cases of the genders it has a plural in: μεχωνώθ (1Ki.7:24#25, ταῖς δέκα μεχωνώθ) is also N-DPF (mw-u2w5klk.705)', () => {
    const got = listed('μεχωνώθ', [cand('μεχωνώθ', 'N-GSF'), cand('μεχωνώθ', 'N-DSF'), cand('μεχωνώθ', 'N-APF', { support: 2 }), cand('μεχωνώθ', 'N-GPF'), cand('μεχωνώθ', 'N-NPN')]);
    for (const code of ['N-DPF', 'N-NPF', 'N-VPF', 'N-DPN', 'N-GPN', 'N-APN']) expect(got).toContain(nfc(`μεχωνώθ ${code}`));
    // a gender the word has no plural in is not given one, and a noun with no genitive or dative of its lemma's form is not made indeclinable
    expect(got).not.toContain(nfc('μεχωνώθ N-DPM'));
    expect(listed('ὄνομα', [cand('ὄνομα', 'N-NSN'), cand('ὄνομα', 'N-ASN'), cand('ὄνομα', 'N-NPN')])).not.toContain(nfc('ὄνομα N-DPN'));
  });

  it('gives χερουβίμ, a Hebrew plural Swete spells -είν, every case of both numbers in the gender it has: τῶν χερουβείν N-GPN (1Ki.8:6#25), τοῦ χερουβείν N-GSN (1Ki.6:25#5)', () => {
    for (const form of ['χερουβείν', 'χερουβεὶν', 'χερουβίμ']) {
      const got = listed(form, [cand('χερουβίμ', 'N-NPN', { support: 1 }), cand('χερουβίμ', 'N-APN'), cand('χερουβίμ', 'N-VPN')]);
      for (const code of ['N-GPN', 'N-DPN', 'N-GSN', 'N-DSN', 'N-NSN', 'N-ASN', 'N-VSN']) expect(got).toContain(nfc(`χερουβίμ ${code}`));
      expect(got.filter((c) => c === nfc('χερουβίμ N-NPN'))).toHaveLength(1);
      // (the masculine and feminine were not offered where the rules read the neuter alone; story mw-u2w5klk.807 offers them too, for the Septuagint has χερουβίμ in the masculine plural: Exo.25:19#29 N-GPM, Psa.79:2#16 N-GPM)
      expect(got).toContain(nfc('χερουβίμ N-GPM'));
    }
    // a masculine plural keeps its gender (Exo.25:19#29 N-GPM)
    expect(listed('χερουβείν', [cand('χερουβίμ', 'N-NPM')])).toContain(nfc('χερουβίμ N-GPM'));
    // a lemma in -ιμ is not made indeclinable where the form is not its spelling
    expect(listed('κλίμακες', [cand('κλίμαξ', 'N-NPF'), cand('σεραφίμ', 'N-NPN')])).not.toContain(nfc('σεραφίμ N-GPN'));
  });

  it('reads a form with a breathing as the lemma the no-ending rules write without one, so αἰλάμ (τῶν αἰλάμ, Eze.8:16#21; τοῖς αἰλάμ, Eze.40:10#21) is an indeclinable noun in the plural too (mw-u2w5klk.744)', () => {
    const rule = (n: number): Partial<WordCandidate> => ({ via: [`rule: αιλαμ- as αιλαμ- (${n} lemmas)`] });
    const rules = [cand('αιλάμ', 'N-NSM', rule(429)), cand('αιλάμ', 'N-GSM', rule(79)), cand('αιλάμ', 'N-DSF', rule(219)), cand('αιλάμ', 'N-GSN', rule(4)), cand('αιλάμ', 'N-NPN', rule(3)), cand('αιλάμ', 'N-APF', rule(2)), cand('αιλάμ', 'N-GPF', rule(1)), cand('αιλάμ', 'N-GPM', rule(1))];
    for (const form of ['αἰλὰμ', 'αἰλάμ', 'αιλάμ']) {
      const got = listed(form, rules);
      for (const code of ['N-DPF', 'N-DPM', 'N-DPN', 'N-GPN', 'N-APM', 'N-NPF']) expect(got, `${form} ${code}`).toContain(nfc(`αιλάμ ${code}`));
    }
  });

  it('offers the accusative plural beside the genitive singular of a noun in -ας, whichever spelling of the iota: ὑδρείας (Jdg.7:16#16) is ὑδρία N-GSF and N-APF', () => {
    const got = listed('ὑδρείας', [cand('ὑδρία', 'N-GSF', { support: 2, via: ['rule: υδρ-ειασ as υδρ-ια (2 lemmas)'] }), cand('ὑδρεία', 'N-APF', { source: 'morpheus' }), cand('ὑδρεία', 'N-GSF', { source: 'morpheus' })]);
    expect(got).toContain(nfc('ὑδρία N-GSF'));
    expect(got).toContain(nfc('ὑδρία N-APF'));
    // the lemma in -α whose genitive is -ης (impure) has no -ας genitive, so its -ας is the accusative plural alone; and the form is not offered a genitive it does not have
    expect(listed('θαλάσσας', [cand('θάλασσα', 'N-APF')])).not.toContain(nfc('θάλασσα N-GSF'));
    // a genitive singular that is not the form's ending is no accusative plural
    expect(listed('σοφίας', [cand('σοφία', 'N-GSF')])).toContain(nfc('σοφία N-APF'));
    expect(listed('ἀρχῆς', [cand('ἀρχή', 'N-GSF')])).not.toContain(nfc('ἀρχή N-APF'));
  });

  it('offers a neuter in -ον that TBESG heads with -ος under its own lemma, beside the lemma in -ος a choice may name: κεφάλαιον N-NSN (Dan.11:41#20)', () => {
    const got = listed('κεφάλαιον', [cand('κεφάλαιος', 'N-NSN'), cand('κεφάλαιος', 'N-ASN'), cand('κεφάλαιος', 'N-VSN')]);
    expect(got).toContain(nfc('κεφάλαιον N-NSN'));
    expect(got).toContain(nfc('κεφάλαιον N-ASN'));
    expect(got).toContain(nfc('κεφάλαιος N-NSN'));
    // not twice, and a neuter of the sigma stem is as it was (ἔλεος, whose Septuagint accusative ἔλεον is a masculine's)
    expect(listed('κεφάλαιον', [cand('κεφάλαιος', 'N-NSN'), cand('κεφάλαιον', 'N-NSN')]).filter((c) => c === nfc('κεφάλαιον N-NSN'))).toHaveLength(1);
    // (and its own nominative and vocative, the neuter's one form: mw-u2w5klk.630; the lemma in -ον is not offered)
    expect(listed('ἔλεον', [cand('ἔλεος', 'N-ASN')])).toEqual([nfc('ἔλεος N-ASN'), nfc('ἔλεος N-NSN'), nfc('ἔλεος N-VSN')]);
  });

  it('writes the name of a capital mid-clause with its capital and drops the verb its letters also spell: Θαρσείς (Jon.1:3#7)', () => {
    const cs = [cand('θαρσείς', 'N-NSM', { support: 429 }), cand('θαρσείς', 'N-NSF', { support: 389 }), cand('θαρσέω', 'V-PAI-2S', { support: 23 })];
    const got = listed('Θαρσεὶς', cs, { capital: () => true });
    expect(got).toContain(nfc('Θαρσείς N-NSM'));
    expect(got.some((c) => c.startsWith('θαρσ'))).toBe(false);
    // a capital that opens a clause is a common word's: as it was
    expect(listed('Θαρσεὶς', cs, { capital: () => false })).toContain(nfc('θαρσέω V-PAI-2S'));
  });

  it('offers a name its nominative: Μαχμάς (Hos.9:6#15), with or without the one reading Morpheus gives it', () => {
    expect(listed('Μαχμάς', [], { capital: () => true })).toContain(nfc('Μαχμάς N-NSM'));
    expect(listed('Μαχμάς', [cand('Μαχμάς', 'N-APM', { source: 'morpheus' })], { capital: () => true })).toContain(nfc('Μαχμάς N-NSM'));
    expect(listed('Λαχεὶς', [], { capital: () => true })).toContain(nfc('Λαχείς N-NSM'));
    expect(listed('Σαττεὶν', [], { capital: () => true })).toContain(nfc('Σαττείν N-ASM'));
    // not a name: no capital mid-clause
    expect(listed('Μαχμάς', [], { capital: () => false })).toEqual([]);
  });

  it('reads a second aorist whose stem the rules do not guess: φύγῃ (Amo.5:19#4) is φεύγω V-2AAS-3S', () => {
    const got = listed('φύγῃ', [cand('φυγή', 'N-DSF')]);
    expect(got).toContain(nfc('φεύγω V-2AAS-3S'));
    expect(got).toContain(nfc('φεύγω V-2AMS-2S'));
    expect(listed('ἀποφύγῃ', [])).toContain(nfc('ἀποφεύγω V-2AAS-3S'));
  });

  it('gives a two-ending adjective its feminine: ἀκάθαρτος A-DSF (Amo.7:17#35), and a three-ending one none', () => {
    expect(listed('ἀκαθάρτῳ', [cand('ἀκάθαρτος', 'A-DSN'), cand('ἀκάθαρτος', 'A-DSM')])).toContain(nfc('ἀκάθαρτος A-DSF'));
    expect(listed('ἰσχυρῷ', [cand('ἰσχυρός', 'A-DSM'), cand('ἰσχυρός', 'A-DSN')])).not.toContain(nfc('ἰσχυρός A-DSF'));
  });

  it('offers the indicative beside the subjunctive of an aorist passive that is spelled alike: παροξύνθη (Hos.8:5#6)', () => {
    const got = listed('παροξύνθη', [cand('παροξύνω', 'V-APS-3S', { support: 5 })]);
    expect(got).toContain(nfc('παροξύνω V-API-3S'));
    expect(listed('παροξύνθητε', [cand('παροξύνω', 'V-APS-2P')])).toContain(nfc('παροξύνω V-API-2P'));
  });

  it('reads the first aorist middle imperative second plural: ἐπιμαρτύρασθε', () => {
    expect(listed('ἐπιμαρτύρασθε', [])).toContain(nfc('ἐπιμαρτύρομαι V-AMM-2P'));
  });

  it('reads a word under the spelling the Septuagint prefers: ἐνκαταλείψω as ἐγκαταλείπω, τεσσερακοστόν as τεσσαρακοστός (Jos.1:5#24, Jos.14:10#10)', () => {
    const seen: string[] = [];
    const parsed = (form: string) => {
      seen.push(nfc(form));
      return nfc(form) === nfc('ἐγκαταλείψω') ? [{ lemma: nfc('ἐγκαταλείπω'), morph: 'V-FAI-1S', support: 3, share: 1, via: ['rule: an ending'] }] : [];
    };
    expect(listed('ἐνκαταλείψω', [], { parsed })).toContain(nfc('ἐγκαταλείπω V-FAI-1S'));
    expect(seen).toContain(nfc('ἐγκαταλείψω'));
    expect(listed('τεσσερακοστόν', [], { parsed: (form) => (nfc(form) === nfc('τεσσαρακοστόν') ? [{ lemma: nfc('τεσσαρακοστός'), morph: 'A-ASM', support: 1, share: 1, via: ['rule: an ending'] }] : []) })).toContain(nfc('τεσσαρακοστός A-ASM'));
    expect(listed('λόγον', [], { parsed })).toEqual([]);
  });

  it('reads ἴδοσαν as ὁράω V-2AAI-3P, and the εἴδω of TAGNT beside it: the unaugmented ἴδον is εἶδον, which the New Testament has by its form, not by an ending rule (Deu.7:19#6)', () => {
    const known = (form: string) => (nfc(form) === nfc('εἶδον') ? [{ lemma: nfc('εἴδω'), morph: 'V-2AAI-1S', support: 55, share: 0.7 }, { lemma: nfc('εἴδω'), morph: 'V-2AAI-3P', support: 22, share: 0.3 }] : []);
    const parsed = (form: string) => (nfc(form) === nfc('εἶδον') ? [{ lemma: nfc('εἴδω'), morph: 'V-PAP-NSN', support: 51, share: 1, via: ['rule: an ending'] }] : []);
    const got = listed('ἴδοσαν', [], { parsed, known });
    expect(got).toEqual([nfc('ὁράω V-2AAI-3P'), nfc('εἴδω V-2AAI-3P')]);
    // a form with no such respelling stays without a candidate
    expect(listed('λόγοσαν', [], { parsed, known })).toEqual([]);
  });

  it('keeps a shipped choice that wrote the name in lower case settling its word (θαρσείς for Θαρσείς, Jon.1:3#7), the exact spelling first', () => {
    const choices = readChoices('Jon.1:3#7\tN-ASF\tθαρσείς\tunsure\t0.50\tmodel: unsure\nJon.1:3#8\tN-NSM\tφοῖνιξ\tunsure\t0.50\tmodel', 'test');
    const words: PendingWord[] = [
      { ref: 'Jon.1:3#7', candidates: [cand('Θαρσείς', 'N-ASF')], notes: [] },
      { ref: 'Jon.1:3#8', candidates: [cand('Φοῖνιξ', 'N-NSM'), cand('φοῖνιξ', 'N-NSM')], notes: [] },
    ];
    const got = applyChoices(words, choices);
    expect(got.refused).toEqual([]);
    expect(got.chosen.map((w) => w.lemma)).toEqual([nfc('Θαρσείς'), nfc('φοῖνιξ')]);
  });

  it('still takes the unmarked choice written when the word had no candidate (Isa.18:1#7 Αἰθιοπία), now that its form is offered as a name beside', () => {
    const choices = readChoices('Isa.18:1#7\tN-GSF\tΑἰθιοπία\t\t0.80\t\nIsa.18:1#8\tN-GSF\tΒαβυλωνία\t\t0.80\t', 'test');
    const [named] = completeReadings([{ ref: 'Isa.18:1#7', candidates: [], notes: [NOTE_NO_CANDIDATE] }], () => nfc('Αἰθιοπίας'), undefined, parser, { capital: () => true }) as PendingWord[];
    expect(named.candidates.length).toBeGreaterThan(0);
    expect(named.candidates.every((c) => c.beside)).toBe(true);
    const got = applyChoices([named, { ref: 'Isa.18:1#8', candidates: [cand('Βαβυλωνία', 'N-NSF')], notes: [] }], choices);
    expect(got.refused.map((r) => r.ref)).toEqual(['Isa.18:1#8']);
    expect(got.chosen.map((w) => `${w.ref} ${w.lemma} ${w.morph}`)).toEqual([nfc('Isa.18:1#7 Αἰθιοπία N-GSF')]);
  });

  it('keeps what it adds beside the candidates: a word is neither settled nor unsettled by it', () => {
    const word: PendingWord = { ref: 'x', candidates: [cand('ἰσχυρός', 'A-APN')], notes: [] };
    const [done] = completeReadings([word], () => nfc('ἰσχυρά'), undefined, parser) as PendingWord[];
    expect(done.candidates.filter((c) => c.beside).map((c) => c.morph)).toContain('A-NPN');
    expect(done.candidates[0]).toBe(word.candidates[0]);
  });
});

describe('the name rule offers a name every case of its gender, under the one lemma, and a name beside the readings that are not (mw-u2w5klk.418)', async () => {
  const tagntRow = (ref: string, form: string, strong: string, morph: string, lemma: string, editions = 'NKO'): string => `${ref}=${editions}\t${form} (x)\tgloss\t${strong}=${morph}\t${lemma}=gloss\tNA28+`;
  const rows = [
    // Saul: the vocative (Acts 9:4) and the accusative (13:21) in NA28, and Σαῦλος, another word, in a minor edition under the same lemma
    tagntRow('Act.9.4#10', 'Σαοὺλ', 'G4549', 'N-VSM-P', 'Σαούλ'),
    tagntRow('Act.13.21#10', 'Σαοὺλ', 'G4549', 'N-ASM-P', 'Σαούλ'),
    tagntRow('Act.9.19#8', 'Σαῦλος', 'G4549', 'N-NSM-P', 'Σαούλ', 'k'),
    // David: the lemma TAGNT writes lists three spellings; TBESG's entry lists them too, each a lemma of its own
    tagntRow('Mat.1.1#4', 'Δαυείδ', 'G1138', 'N-GSM-P', 'Δαυείδ, Δαυίδ, Δαβίδ'),
    tagntRow('Mat.1.6#2', 'Δαυείδ', 'G1138', 'N-ASM-P', 'Δαυείδ, Δαυίδ, Δαβίδ'),
    tagntRow('Mat.9.27#9', 'Δαυείδ', 'G1138', 'N-GSM-P', 'Δαυείδ, Δαυίδ, Δαβίδ'),
    tagntRow('Mat.1.6#9', 'Δαυείδ', 'G1138', 'N-NSM-P', 'Δαυείδ, Δαυίδ, Δαβίδ'),
    // Judah declines (Ἰούδα, Ἰούδαν): its spellings share their first letters
    tagntRow('Mat.1.2#9', 'Ἰούδαν', 'G2455', 'N-ASM-P', 'Ἰούδας'),
    tagntRow('Mat.1.3#9', 'Ἰούδα', 'G2455', 'N-GSM-P', 'Ἰούδας'),
  ];
  const tbesgRows = [
    'G4549\tG4549G =\tG3972G\tΣαούλ\tSaoul\tN:N-M-P\tSaul\t <b>Σαούλ</b>, ὁ indecl. <BR /> (Heb. שָׁאוּל) <BR /><b>Saul</b>',
    'G1138\tG1138 =\tG1138\tΔαυείδ, Δαυίδ, Δαβίδ\tDavid\tN:N-M-P\tDavid\t <b>Δαυείδ</b>, ὁ indecl. (Heb. דָּוִד)',
    'G2455\tG2455 =\tG2455\tἸούδας\tIoudas\tN:N-M-P\tJudah\t <b>Ἰούδας</b>, -α, ὁ, <BR /> <b>Judah</b>, <b>Ἰούδα</b>, ὁ, indecl. (Heb. יְהוּדָה)',
  ];
  const names = indeclinableNames(dictionaryRows(readTagnt([rows.join('\n')])), readTbesgNames(tbesgRows.join('\n'))) ;
  const cand = (lemma: string, morph: string): { lemma: string; morph: string } => ({ lemma: nfc(lemma), morph });
  const MASCULINE = ['N-NSM', 'N-GSM', 'N-DSM', 'N-ASM', 'N-VSM'];

  it('lists Σαούλ in the nominative, genitive and dative beside the vocative and accusative the New Testament has: Σαούλ has Σαῦλος, no ending of its own, in a minor edition (1Sa.9:2#7, 26:2#3, 31:4#3)', () => {
    const have = [cand('Σαούλ', 'N-VSM'), cand('Σαούλ', 'N-ASM')];
    for (const form of ['Σαούλ', 'Σαοὺλ', 'Σαοὐλ']) expect(nameCandidates(nfc(form), have, names).map((c) => c.morph), form).toEqual(['N-NSM', 'N-GSM', 'N-DSM']);
    expect(nameCandidates(nfc('Σαούλ'), have, names).every((c) => c.lemma === nfc('Σαούλ'))).toBe(true);
  });

  it('keeps Ἰούδας a declined name: its spellings share their stem, and TBESG’s line about the tribe does not make it indeclinable', () => {
    expect(nameCandidates(nfc('Ἰούδα'), [], names)).toEqual([]);
    expect(names.lemma.has(nfc('Ἰούδας'))).toBe(false);
  });

  it('does not offer Δαυείδ a second lemma beside the one TAGNT writes with its spellings, so lxx:choose needs none named (1Sa 8-12 had both)', () => {
    const long = nfc('Δαυείδ, Δαυίδ, Δαβίδ');
    expect([...names.lemma.keys()].filter((l) => l.startsWith(nfc('Δαυ')))).toEqual([long]);
    const have = [cand(long, 'N-GSM'), cand(long, 'N-ASM'), cand(long, 'N-NSM')];
    const owed = nameCandidates(nfc('Δαυείδ'), have, names);
    expect(owed.map((c) => c.morph)).toEqual(['N-DSM', 'N-VSM']);
    expect(new Set(owed.map((c) => c.lemma))).toEqual(new Set([long]));
    // a spelling TBESG lists and TAGNT's form does not have is read as the same name
    expect(nameCandidates(nfc('Δαυίδ'), [], names).every((c) => c.lemma === long)).toBe(true);
    for (const morph of MASCULINE) expect(has(nameCandidates(nfc('Δαυίδ'), [], names), long, morph), morph).toBe(true);
  });

  it('still settles a choice that named the lemma Δαυείδ alone, and ships the lemma it wrote', () => {
    const long = nfc('Δαυείδ, Δαυίδ, Δαβίδ');
    expect(sameLemma(nfc('Δαυείδ'), long)).toBe(true);
    expect(sameLemma(long, nfc('Δαυίδ'))).toBe(true);
    expect(sameLemma(nfc('ἥ'), nfc('ὅς, ἥ'))).toBe(false);
    const words: PendingWord[] = [
      { ref: 'Gen.1:1#1', candidates: [{ lemma: long, morph: 'N-DSM', support: 3, share: 1, via: [] }], notes: [] },
      { ref: 'Gen.1:1#2', candidates: [{ lemma: long, morph: 'N-DSM', support: 3, share: 1, via: [] }], notes: [] },
    ];
    const choices = readChoices(`Gen.1:1#1\tN-DSM\t${nfc('Δαυείδ')}\t\t0.80\t\nGen.1:1#2\tN-DSM\t\t\t0.80\t`, 'test');
    const got = applyChoices(words, choices);
    expect(got.refused).toEqual([]);
    expect(got.chosen.map((w) => w.lemma)).toEqual([nfc('Δαυείδ'), long]);
  });

  it('reads an ending of a name Greek does not decline: Βηρσάβεε (1Sa.30:30#8), Ἐσθεῖε (30:28#15), Νοό', () => {
    for (const form of ['Βηρσάβεε', 'Ἐσθεῖε', 'Νοό']) expect(formNameReadings(nfc(form)).map((c) => c.morph).length, form).toBe(15);
    expect(formNameReadings(nfc('Ἀχειρὲ')).map((c) => c.morph).length).toBe(15);
    // a name in -ς has its nominative first, then (story mw-u2w5klk.448) the cases an indeclinable name has
    expect(formNameReadings(nfc('Ἰαβείς')).map((c) => `${c.lemma} ${c.morph}`).slice(0, 2)).toEqual([nfc('Ἰαβείς N-NSM'), nfc('Ἰαβείς N-NSF')]);
    expect(formNameReadings('λόγος')).toEqual([]);
  });

  it('offers a word only Morpheus reads the name its shape gives beside: Χεβρών in every case (1Sa.30:31#4), Ἰαβείς as a name (31:11#5), Γάλγαλα in the accusative (7:16#11)', () => {
    const morph = (cs: Array<{ lemma: string; morph: string }>): string[] => cs.map((c) => c.morph);
    const hebron = nameBesideMorpheus(nfc('Χεβρών'), [cand('Χεβρών', 'N-NSM'), cand('Χεβρών', 'N-VSM')]);
    expect(morph(hebron)).toContain('N-DSM');
    expect(morph(hebron)).not.toContain('N-NSM');
    expect(hebron.every((c) => c.lemma === nfc('Χεβρών'))).toBe(true);
    expect(nameBesideMorpheus(nfc('Ἰαβεὶς'), [cand('ἰάπτω', 'V-2APP-NSM'), cand('ἰάπτω', 'V-2APP-VSM')]).map((c) => `${c.lemma} ${c.morph}`).slice(0, 2)).toEqual([nfc('Ἰαβείς N-NSM'), nfc('Ἰαβείς N-NSF')]);
    const galgala = nameBesideMorpheus(nfc('Γάλγαλα'), [cand('Γάλγαλα', 'N-NSF'), cand('Γάλγαλα', 'N-VSF')]);
    expect(morph(galgala)).toEqual(['N-GSF', 'N-DSF', 'N-ASF']);
  });

  it('leaves a Greek name Morpheus reads right as it is: Λυδοί from Λυδός, Βαναίας in -ς with a capital lemma, Συριστί an adverb, Αἰθιοπία in -ία', () => {
    expect(nameBesideMorpheus(nfc('Λυδοὶ'), [cand('Λυδός', 'N-NPM'), cand('Λυδός', 'N-VPM')])).toEqual([]);
    expect(nameBesideMorpheus(nfc('Βαναίας'), [cand('Βαναίας', 'N-NSM')])).toEqual([]);
    expect(nameBesideMorpheus(nfc('Συριστί'), [cand('Συριστί', 'ADV')])).toEqual([]);
    expect(nameBesideMorpheus(nfc('Αἰθιοπία'), [cand('Αἰθιοπία', 'N-NSF'), cand('Αἰθιοπία', 'N-VSF')])).toEqual([]);
  });

  it('writes them into a book’s pending word, beside Morpheus’s readings and marked beside, so a choice written before them still settles the word', () => {
    const verse = ['Εἰς', 'Χεβρών'];
    const input: DeriveInput = { versification: '1\t1Sa.30:31', words: verse.map((w, i) => `${i + 1}\t${w}`).join('\n'), tagnt: [rows.join('\n')], tbesg: tbesgRows.join('\n') };
    const trained = train(input);
    const cache = new Map([[nfc('Χεβρών'), { analyses: [{ lemma: nfc('Χεβρών'), code: 'N-NSM' }, { lemma: nfc('Χεβρών'), code: 'N-VSM' }], unmapped: 0 }]]);
    const got = deriveBook(input, '1sa', undefined, trained, undefined, cache);
    const word = got.pending.find((w) => w.ref === '1Sa.30:31#2')!;
    // Morpheus's two readings of Χεβρών are the rules' own too (a host with no cache offers them, mw-u2w5klk.934): the source form, not beside; the others are beside
    expect(word.candidates.slice(0, 2).map((c) => supportOf(c))).toEqual(['form', 'form']);
    expect(word.candidates.slice(0, 2).map((c) => c.morph)).toEqual(['N-NSM', 'N-VSM']);
    expect(word.candidates.map((c) => c.morph)).toContain('N-DSM');
    expect(word.candidates.slice(2).filter((c) => c.source === 'form').every((c) => c.beside)).toBe(true);
    expect(word.notes).toContain(NOTE_CAPITAL_NAME);
    const old = applyChoices(got.pending, readChoices('1Sa.30:31#2\tN-NSM\t\t\t0.80\t', 'test'));
    expect(old.refused).toEqual([]);
    expect(old.chosen.map((w) => `${w.lemma} ${w.morph}`)).toEqual([nfc('Χεβρών N-NSM')]);
  });
});

describe('the nominative beside a vocative alone: the same form in the plural and in the neuter (mw-u2w5klk.417)', () => {
  const row = (n: number, lemma: string, pos: string): string => `G${8900 + n}\tG${8900 + n} =\tG${8900 + n}\t${lemma}\tx\t${pos}\tgloss\t`;
  const lexicon = readTbesg([['ἀπερίτμητος', 'G:A'], ['ἔργον', 'G:N-N']].map(([l, p], i) => row(i, l, p)).join('\n'));
  const parser = { lexicon, ntPos: new Map<string, Set<string>>() };
  const cand = (lemma: string, morph: string, extra: Partial<WordCandidate> = {}): WordCandidate => ({ lemma: nfc(lemma), morph, support: 1, share: 1, via: ['rule: an ending'], ...extra });
  const listed = (form: string, candidates: WordCandidate[]): WordCandidate[] =>
    completeReadings([{ ref: 'x', candidates, notes: [] } as PendingWord], () => nfc(form), undefined, parser)[0].candidates;

  it('offers ἀπερίτμητοι (1Sa.31:4#22, Acts 7:51 is its only New Testament use) its nominative beside the vocative, masculine and feminine, marked beside', () => {
    const got = listed('ἀπερίτμητοι', [cand('ἀπερίτμητος', 'A-VPM', { support: 1 }), cand('ἀπερίτμητος', 'A-VPF', { support: 0 })]);
    expect(got.map((c) => `${c.lemma} ${c.morph}`)).toEqual([nfc('ἀπερίτμητος A-VPM'), nfc('ἀπερίτμητος A-VPF'), nfc('ἀπερίτμητος A-NPM'), nfc('ἀπερίτμητος A-NPF')]);
    // the nominative masculine is a reading the adjective's own endings give too (mw-u2w5klk.631, `adjectiveReadings`: -οι is NPM and VPM): beside as well, by that rule; the feminine is the nominative rule's
    expect(got.slice(2).every((c) => c.beside === true)).toBe(true);
    expect(got.filter((c) => c.beside).map((c) => [c.morph, c.via?.[0]])).toEqual([['A-NPM', VIA_ADJECTIVE_ENDING], ['A-NPF', VIA_NOMINATIVE]]);
  });

  it('does it for a neuter vocative, and not for a singular masculine or feminine vocative (a different form), nor twice', () => {
    expect(listed('ἔργα', [cand('ἔργον', 'N-VPN')]).map((c) => c.morph)).toContain('N-NPN');
    expect(listed('λόγε', [cand('λόγος', 'N-VSM')]).map((c) => c.morph)).toEqual(['N-VSM']);
    expect(listed('ἀπερίτμητοι', [cand('ἀπερίτμητος', 'A-VPM'), cand('ἀπερίτμητος', 'A-NPM')]).filter((c) => c.morph === 'A-NPM')).toHaveLength(1);
  });
});

// The cases of a word the listing left out (story mw-u2w5klk.448, a fold of .402, .441, .444, .445, .452, .454, .455, .456 (its second finding) and .457): a name, an indeclinable, an adjective and a letter
// numeral offered only in the nominative or not at all, so the oblique-case uses were guesses. Each is a reading the form has, added beside the candidates (scripts/lxx/complete.ts, scripts/lxx/parser.ts formNameReadings).
describe('the cases a name, an adjective and a letter numeral have that the listing left out (mw-u2w5klk.448)', () => {
  const row = (n: number, lemma: string, pos: string): string => `G${8700 + n}\tG${8700 + n} =\tG${8700 + n}\t${lemma}\tx\t${pos}\tgloss\t`;
  const lexicon = readTbesg([['πραΰς', 'G:A'], ['ὀξύς', 'G:A'], ['βαρύς', 'G:A'], ['πολύς', 'G:A'], ['διπλοῦς', 'G:A'], ['ἰχθύς', 'G:N-M'], ['ἀριστερός', 'G:A']].map(([l, p], i) => row(i, l, p)).join('\n'));
  const parser = { lexicon, ntPos: new Map<string, Set<string>>() };
  const cand = (lemma: string, morph: string, extra: Partial<WordCandidate> = {}): WordCandidate => ({ lemma: nfc(lemma), morph, support: 1, share: 1, via: ['rule: an ending'], ...extra });
  const listed = (form: string, candidates: WordCandidate[], extra?: Parameters<typeof completeReadings>[4]): string[] => {
    const word: PendingWord = { ref: 'x', candidates, notes: candidates.length ? ['not in the New Testament: for the parser'] : [NOTE_NO_CANDIDATE] };
    return completeReadings([word], () => nfc(form), undefined, parser, extra)[0].candidates.map((c) => `${c.lemma} ${c.morph}`);
  };
  const named = { capital: () => true };

  it('gives an adjective in -ύς the cases of its three endings: πραείᾳ (Dan.4:16#29) is πραΰς A-DSF, not only A-NSF', () => {
    const got = listed('πραείᾳ', [cand('πραΰς', 'A-NSF', { support: 3, analogy: true })]);
    expect(got).toContain(nfc('πραΰς A-DSF'));
    expect(got).toContain(nfc('πραΰς A-NSF'));
    expect(listed('πραείας', [cand('πραΰς', 'A-NSF')])).toEqual(expect.arrayContaining([nfc('πραΰς A-GSF'), nfc('πραΰς A-APF')]));
    expect(listed('ὀξέος', [])).toEqual(expect.arrayContaining([nfc('ὀξύς A-GSM'), nfc('ὀξύς A-GSN')]));
    expect(listed('βαρέα', [cand('βαρύς', 'A-NPN')]).filter((c) => c.endsWith('A-NPN'))).toHaveLength(1);
    // the stem of such an adjective carries no accent: πόλεις is not πολύς, βάρει not βαρύς; and an adjective in -οῦς (διπλοῦν) is not one in -ύς
    expect(listed('πόλεις', [cand('πόλις', 'N-NPF')]).some((c) => c.includes(' A-'))).toBe(false);
    expect(listed('διπλοῦν', [cand('διπλοῦς', 'A-ASN')]).some((c) => c.endsWith('A-ASM'))).toBe(false);
  });

  it('does it only for an adjective TBESG has in -ύς, not for a noun in -ύς, and marks each reading beside', () => {
    expect(listed('ἰχθείᾳ', [cand('ἰχθύς', 'N-DSF')]).some((c) => c.includes(' A-'))).toBe(false);
    const word: PendingWord = { ref: 'x', candidates: [cand('πραΰς', 'A-NSF')], notes: [] };
    const got = completeReadings([word], () => nfc('πραείᾳ'), undefined, parser)[0] as PendingWord;
    expect(got.candidates.find((c) => c.morph === 'A-DSF')?.beside).toBe(true);
  });

  it('offers a first-declension feminine of an adjective in -ός its neuter plural: ἀριστερά (2Sa.2:19#15) after εἰς with δεξιά is A-APN, A-NPN', () => {
    const got = listed('ἀριστερά', [cand('ἀριστερός', 'A-NSF', { support: 1 })]);
    expect(got).toEqual(expect.arrayContaining([nfc('ἀριστερός A-APN'), nfc('ἀριστερός A-NPN'), nfc('ἀριστερός A-VPN')]));
    // not for a form that is not in -α, and not for a noun
    expect(listed('ἀριστερᾷ', [cand('ἀριστερός', 'A-DSF')]).some((c) => c.endsWith('PN'))).toBe(false);
    expect(listed('ἡμέρα', [cand('ἡμέρα', 'N-NSF')]).some((c) => c.endsWith('APN'))).toBe(false);
  });

  it('offers a name in -ας its genitive in -α: Ἀβειγαίας (1Sa.25:39#41), Ἰρυδαίας, Καρμηλίας, Σαρουίας are N-GSF of Ἀβειγαία and the rest; Μαχμάς keeps its nominative', () => {
    const got = listed('Ἀβειγαίας', [], named);
    expect(got).toContain(nfc('Ἀβειγαία N-GSF'));
    expect(got).toContain(nfc('Ἀβειγαίας N-NSM'));
    expect(got).toContain(nfc('Ἀβειγαίας N-NSF'));
    for (const form of ['Ἰρυδαίας', 'Καρμηλίας', 'Σαρουίας']) expect(listed(form, [], named), form).toContain(nfc(`${form.slice(0, -1)} N-GSF`));
    expect(formNameReadings(nfc('Ἀβειγαίας')).map((c) => `${c.lemma} ${c.morph}`)).toEqual(expect.arrayContaining([nfc('Ἀβειγαία N-GSF')]));
  });

  it('offers a name in -ις/-ιδος its genitive under the nominative: Ἰσραηλίτιδος (2Sa.3:2#17), Γαλααδείτιδος (2Sa.2:4#27)', () => {
    expect(listed('Ἰσραηλίτιδος', [], named)).toEqual(expect.arrayContaining([nfc('Ἰσραηλείτις N-GSF'), nfc('Ἰσραηλείτις N-GSM')]));
    expect(listed('Γαλααδείτιδος', [], named)).toContain(nfc('Γαλααδείτις N-GSF'));
  });

  it('offers the accusative plural of a name in -ις its case under the nominative: Μωαβείτιδας, Ἀμμανίτιδας (1Ki.11:1#23-24; story mw-u2w5klk.713)', () => {
    expect(listed('Μωαβείτιδας', [], named)).toContain(nfc('Μωαβείτις N-APF'));
    // (a name in -ίτις is the lemma in -είτις: story mw-u2w5klk.890)
    expect(listed('Ἀμμανίτιδας', [], named)).toContain(nfc('Ἀμμανείτις N-APF'));
    // the genitive of a name in -ις is still read (Ἰσραηλίτιδος), and a word in lower case is not a name
    expect(listed('Ἰσραηλίτιδος', [], named)).toContain(nfc('Ἰσραηλείτις N-GSF'));
    expect(listed('μωαβείτιδας', [], named)).toEqual([]);
  });

  it('offers a name in -είν the plural masculine too: Χεττιείν (1Ki.10:33#21), Ῥαφαείν, Ὀμμείν, a people the Septuagint writes in the Hebrew plural (story mw-u2w5klk.713)', () => {
    for (const form of ['Χεττιεὶν', 'Ῥαφαεὶν', 'Ὀμμεὶν', 'Σαττεὶν']) {
      const got = listed(form, [], { capital: () => true });
      const lemma = nfc(form).normalize('NFD').replaceAll('̀', '́').normalize('NFC');
      for (const c of ['N', 'G', 'D', 'A', 'V']) expect(got, form).toContain(`${lemma} N-${c}PM`);
      expect(got, form).toContain(`${lemma} N-DSM`);
    }
    // a name in another Hebrew ending is not given a plural
    expect(listed('Γαιδάδ', [], { capital: () => true }).some((c) => /N-.PM$/.test(c))).toBe(false);
  });

  it('offers a name in -είν or -είμ the feminine and neuter plural too, in every case: Χεττιείν N-APN (2Ki.23:7#12 writes the women who wove so in lower case, χεττιεὶν), Βααλείμ N-DPM and N-GPM (2Ch.33:3#17, 34:4#10) (story mw-u2w5klk.802, from .790 and .793)', () => {
    for (const form of ['Χεττιεὶν', 'Ῥαφαεὶν', 'Βααλεὶμ']) {
      const got = listed(form, [], { capital: () => true });
      const lemma = nfc(form).normalize('NFD').replaceAll('̀', '́').normalize('NFC');
      for (const k of ['N', 'G', 'D', 'A', 'V']) for (const g of ['M', 'F', 'N']) expect(got, form).toContain(`${lemma} N-${k}P${g}`);
    }
    // a name of another Hebrew ending, or one in -αίμ (Ἐφραίμ), has no plural
    for (const form of ['Γαιδάδ', 'Ἐφραίμ']) expect(listed(form, [], { capital: () => true }).some((c) => /N-.P[MFN]$/.test(c)), form).toBe(false);
  });

  it('offers the genitive of a name in -είας under it as well as under -εῖος: Ἀμεσσείου (2Ki.14:15#15, Amaziah), Ὀχοζείου (2Ki.1:3#15) (story mw-u2w5klk.802, the guess rows of 1 and 2 Kings)', () => {
    for (const [form, lemma, greek] of [['Ἀμεσσείου', 'Ἀμεσσείας', 'Ἀμεσσεῖος'], ['Ὀχοζείου', 'Ὀχοζείας', 'Ὀχοζεῖος']]) {
      expect(listed(form, [], { capital: () => true }), form).toEqual(expect.arrayContaining([nfc(`${lemma} N-GSM`), nfc(`${greek} N-GSM`)]));
    }
    // Haggai's -αίου is a Greek -αῖος name's alone
    expect(listed('Ἁγγαίου', [], { capital: () => true }).some((c) => c.startsWith(nfc('Ἁγγαίας')))).toBe(false);
  });

  it('offers a name in -ῖται, -ῖτιν, -ῖτιδι, -ειτῶν its case under the nominative in -ίτης/-ίτις (story mw-u2w5klk.491): Γαλααδεῖτιν, Γαβαωνεῖται, Μωαβειτῶν, Σουμανείτιδι', () => {
    const want: Array<[string, string[]]> = [
      ['Γαλααδεῖτιν', ['Γαλααδείτις N-ASF', 'Γαλααδείτις N-ASM']],
      ['Βασανεῖτιν', ['Βασανείτις N-ASF']],
      ['Γαβαωνεῖται', ['Γαβαωνείτης N-NPM', 'Γαβαωνείτης N-VPM']],
      ['Ἀμαληκεῖται', ['Ἀμαληκείτης N-NPM']],
      ['Ἰσμαηλεῖται', ['Ἰσμαηλείτης N-NPM']],
      ['Μωαβειτῶν', ['Μωαβείτης N-GPM', 'Μωαβείτις N-GPF']],
      ['Σουμανείτιδι', ['Σουμανείτις N-DSF', 'Σουμανείτις N-DSM']],
    ];
    for (const [form, readings] of want) {
      const got = listed(form, [], named);
      for (const r of readings) expect(got, form).toContain(nfc(r));
    }
    // beside, never settling; a verb that opens a quotation, or a word in lower case, is not read so
    const one = completeReadings([{ ref: 'x', candidates: [], notes: [NOTE_NO_CANDIDATE] } as PendingWord], () => nfc('Γαλααδεῖτιν'), undefined, parser, named)[0];
    expect(one.candidates.every((c) => c.beside === true && c.source === 'form')).toBe(true);
    expect(listed('γαλααδεῖτιν', [], named)).toEqual([]);
    expect(listed('Ἐγένετο', [], named).some((c) => /ίτ/.test(c))).toBe(false);
  });

  it('offers a Greek-declined name its oblique case under the nominative lemma: Μωσῇ (Exo.12:28#11), Μωσῆν (Exo.33:9#23), Φερεζαῖον (Exo.23:23#17), Γοδολίαν, Σεδεκίαν, Ἀζαρίου, Ἁγγαίου (story mw-u2w5klk.461)', () => {
    const want: Array<[string, string[]]> = [
      ['Μωσῇ', ['Μωσῆς N-DSM']],
      ['Μωσῆν', ['Μωσῆς N-ASM']],
      ['Φερεζαῖον', ['Φερεζαῖος N-ASM']],
      ['Γοδολίαν', ['Γοδολίας N-ASM']],
      ['Σεδεκίαν', ['Σεδεκίας N-ASM']],
      ['Ἀζαρίου', ['Ἀζαρίας N-GSM']],
      ['Ἁγγαίου', ['Ἁγγαῖος N-GSM']],
      ['Ἰούδαν', ['Ἰούδας N-ASM']],
      ['Ἁγγαίῳ', ['Ἁγγαῖος N-DSM']],
    ];
    for (const [form, readings] of want) {
      const got = listed(form, [], named);
      for (const r of readings) expect(got, form).toContain(nfc(r));
    }
    // beside, never settling; and none for a form in lower case or in a clause's first place
    const one = completeReadings([{ ref: 'x', candidates: [], notes: [NOTE_NO_CANDIDATE] } as PendingWord], () => nfc('Μωσῇ'), undefined, parser, named)[0];
    expect(one.candidates.length).toBeGreaterThan(0);
    expect(one.candidates.every((c) => c.beside === true && c.source === 'form')).toBe(true);
    expect(listed('μωσῇ', [], named)).toEqual([]);
    expect(formNameReadings(nfc('Μωσῆς'))).toEqual(expect.arrayContaining([{ lemma: nfc('Μωσῆς'), morph: 'N-NSM' }]));
  });

  it('offers a name in -είς, -ούς, -ης its cases when it does not decline: Ἰαβείς (1Sa.11:1#21, Jdg.21:8#24), Ἀγχούς (1Sa.27:10#14), Ἀμείς (1Sa.25:44#14), Σελλής (2Sa.3:15#14)', () => {
    for (const form of ['Ἰαβεὶς', 'Ἀγχούς', 'Ἀμεὶς', 'Σελλής']) {
      const got = listed(form, [], named);
      const lemma = nfc(form).normalize('NFD').replaceAll('̀', '́').normalize('NFC');
      for (const code of ['N-NSM', 'N-GSM', 'N-DSM', 'N-ASM']) expect(got, form).toContain(`${lemma} ${code}`);
    }
    // the same beside the one reading Morpheus gives Ἰαβείς (the aorist participle of ἰάπτω)
    expect(nameBesideMorpheus(nfc('Ἰαβεὶς'), [cand('ἰάπτω', 'V-2APP-NSM'), cand('ἰάπτω', 'V-2APP-VSM')]).map((c) => `${c.lemma} ${c.morph}`)).toContain(nfc('Ἰαβείς N-GSM'));
    // a Greek name Morpheus reads right is left as it is
    expect(nameBesideMorpheus(nfc('Βαναίας'), [cand('Βαναίας', 'N-NSM')])).toEqual([]);
  });

  it('reads Μειχαία (Jdg.17:4#29) and Μειχαίᾳ (18:23#11) as cases of the name Μειχαίας', () => {
    expect(listed('Μειχαία', [], named)).toEqual(expect.arrayContaining([nfc('Μειχαίας N-GSM'), nfc('Μειχαία N-NSF')]));
    expect(listed('Μειχαίᾳ', [], named)).toEqual(expect.arrayContaining([nfc('Μειχαίας N-DSM'), nfc('Μειχαία N-DSF')]));
    // no capital mid-clause: a common word's
    expect(listed('Μειχαία', [], { capital: () => false })).toEqual([]);
  });

  it('reads a name after punctuation or at the start of a clause when its ending is a Hebrew name’s: Ἰωναθάν (2Sa.1:25#8), Ἰωάβ (3:30#1)', () => {
    const opening = { capital: () => false, opening: () => true };
    expect(listed('Ἰωναθάν', [], opening)).toEqual(expect.arrayContaining([nfc('Ἰωναθάν N-VSM'), nfc('Ἰωναθάν N-GSM')]));
    expect(listed('Ἰωὰβ', [], opening)).toContain(nfc('Ἰωάβ N-NSM'));
    // a clause's first word that is not a Hebrew name's is read as a Greek name only by the endings that are a name's (-ς, the genitive -ου and the dative -ῳ), see the next test; and, with no reading from any rule at all, the -ία of
    // a verse's first word (Βαναία, Ezr.10:35#1, listed as at 10:30#7), which no verb ends in (story mw-u2w5klk.844; this line said [] before it)
    expect(listed('Μειχαία', [], opening)).toEqual(expect.arrayContaining([nfc('Μειχαία N-NSF'), nfc('Μειχαίας N-GSM')]));
    expect(listed('Ἐνκαταλέλοιπα', [], opening)).toEqual([]);
    expect(listed('Ἰωναθάν', [], { capital: () => false })).toEqual([]);
  });

  it('reads the accusative plural of a name in -ίτις at the start of a clause too: Μωαβείτιδας after a high point (1Ki.11:1#23; story mw-u2w5klk.713)', () => {
    const opening = { capital: () => false, opening: () => true };
    expect(listed('Μωαβείτιδας', [], opening)).toContain(nfc('Μωαβείτις N-APF'));
    // another plural a clause's first word may be is still not read as a name's
    expect(listed('Ἀσπίδας', [], opening).some((c) => /N-.P/.test(c))).toBe(false);
  });

  it('reads a Greek-declined name at the start of a clause as a name too: Ἐλιοῦς (Job.32:4#1), Μωσῆς (Exo.11:10#1), Ἁγγαίου (Psa.145:1#2), Μειχαίας (Jer.33:18#1); a verb that opens one is not (mw-u2w5klk.484)', () => {
    const opening = { capital: () => false, opening: () => true };
    expect(listed('Ἐλιοῦς', [], opening)).toEqual(expect.arrayContaining([nfc('Ἐλιοῦς N-NSM')]));
    expect(listed('Μωσῆς', [], opening)).toEqual(expect.arrayContaining([nfc('Μωσῆς N-NSM')]));
    expect(listed('Ἁγγαίου', [], opening)).toEqual(expect.arrayContaining([nfc('Ἁγγαῖος N-GSM')]));
    expect(listed('Μειχαίας', [], opening)).toEqual(expect.arrayContaining([nfc('Μειχαίας N-NSM'), nfc('Μειχαία N-GSF')]));
    // beside, never settling, as at a capital mid-clause
    const one = completeReadings([{ ref: 'x', candidates: [], notes: [NOTE_NO_CANDIDATE] } as PendingWord], () => nfc('Ἐλιοῦς'), undefined, parser, opening)[0];
    expect(one.candidates.every((c) => c.beside === true && c.source === 'form')).toBe(true);
    // the verbs' endings are not a name's: -σαν (Ἀναστήτωσαν), -ον (Κέκραξον), -α (Ἐνκαταλέλοιπα), -θην
    for (const verb of ['Ἀναστήτωσαν', 'Κέκραξον', 'Ἐνκαταλέλοιπα', 'Ἐλήμφθη', 'Ἐγενήθην']) expect(listed(verb, [], opening), verb).toEqual([]);
    // a verb in -εις or -ῃς that opens a clause (Κατεπεποίθεις, Eze.16:15#1: the perfect, second person) is no name's nominative either (mw-u2w5klk.507); a name's -είς with its acute stays
    for (const verb of ['Κατεπεποίθεις', 'Ἐπιθυμήσεις', 'Ἀποκτείνῃς', 'Ποιῇς']) expect(listed(verb, [], opening), verb).toEqual([]);
    expect(listed('Ἰαβείς', [], opening)).toEqual(expect.arrayContaining([nfc('Ἰαβείς N-NSM')]));
    expect(listed('Ἐλιοῦς', [], opening)).toEqual(expect.arrayContaining([nfc('Ἐλιοῦς N-NSM')]));
    // and the same ending with no capital in the way is read as before: nothing
    expect(listed('Ἐλιοῦς', [], { capital: () => false })).toEqual([]);
    // the same form mid-clause (a capital that is a name's) keeps every reading of the name, the verbs' endings still skipped
    expect(listed('Ἀναστήτωσαν', [], { capital: () => true })).toEqual([]);
  });

  it('reads a capital that opens a clause by its lower-case form in the Morpheus cache: ᾌσατε (Psa.95:1#11) as ᾄσατε, ἀείδω (mw-u2w5klk.484)', () => {
    const opening = { capital: () => false, opening: () => true };
    const cache = new Map([[nfc('ᾄσατε'), { analyses: [{ lemma: nfc('ἀείδω'), code: 'V-AAM-2P' }], unmapped: 0 }], [nfc('ᾌσατε'), { analyses: [], unmapped: 0 }]]);
    const run = (form: string, context: Parameters<typeof completeReadings>[4], morpheus: Map<string, { analyses: { lemma: string; code: string }[]; unmapped: number }> | null = cache) =>
      completeReadings([{ ref: 'x', candidates: [], notes: [NOTE_NO_CANDIDATE] } as PendingWord], () => nfc(form), morpheus ?? undefined, parser, context)[0].candidates.map((c) => `${c.lemma} ${c.morph}`);
    expect(run('ᾌσατε', opening)).toContain(nfc('ἀείδω V-AAM-2P'));
    // a form that is not a clause's first word is not asked in lower case, and a book with no cache has nothing to ask
    expect(run('ᾌσατε', { capital: () => false })).toEqual([]);
    expect(run('ᾌσατε', opening, null)).toEqual([]);
    // a form already in lower case is its own key: nothing new is asked
    expect(run('ᾄσατε', opening)).toEqual([]);
  });

  it('offers a letter with a tick the number it stands for: β᾽ (Jdg.20:24#13) is δύο and δεύτερος, η᾽ ὀκτώ, ι᾽ δέκα (20:25#23, #25), with the readings the letter has as a word', () => {
    expect(listed('β᾽', [])).toEqual(expect.arrayContaining([nfc('δύο A-NUI'), nfc('δεύτερος A-DSF'), nfc('δεύτερος A-NSM')]));
    expect(listed('η᾽', [cand('ὁ', 'T-NSF', { support: 999 })])).toEqual(expect.arrayContaining([nfc('ὁ T-NSF'), nfc('ὀκτώ A-NUI')]));
    expect(listed('ι᾽', [cand('εἰ', 'COND')])).toEqual(expect.arrayContaining([nfc('εἰ COND'), nfc('δέκα A-NUI'), nfc('δέκατος A-DSF')]));
    expect(listed('κ᾽', [])).toContain(nfc('εἴκοσι A-NUI'));
    // the hundreds are plural adjectives (Num.1:21#13 φ᾽, 26:31#12 χ᾽)
    expect(listed('φ᾽', [])).toEqual(expect.arrayContaining([nfc('πεντακόσιοι A-NPM'), nfc('πεντακόσιοι A-APN')]));
    expect(listed('χ᾽', [])).toContain(nfc('ἑξακόσιοι A-NPM'));
    expect(listed('ϡ᾽', [])).toContain(nfc('ἐνακόσιοι A-NPM'));
    // the keraia, and a word that is not a lone letter, are as they were
    expect(listed('βʹ', [])).toContain(nfc('δύο A-NUI'));
    expect(listed('ἀπ᾽', [])).toEqual([]);
    expect(listed('βα', [])).toEqual([]);
  });
});

// Fold 3A of the Septuagint listing's name bugs (story mw-u2w5klk.438: mw-u2w5klk.421, .428, and .424's name half): one name rule (parser.ts formNameLemma, formNameReadings, nameBesideMorpheus, nameOtherGender)
// gives a name its other cases (a plural place name), its short forms (Ὤγ), the readings a lexicon or Morpheus shadows (Λεία as λεία, Καδής as κάδος) and its other gender (Ἅνναν as Ἄννα).
describe('the name rule: plural cases, short names, shadowed names, the other gender (mw-u2w5klk.438)', () => {
  const lexicon = readTbesg('');
  const parser = { lexicon, ntPos: new Map<string, Set<string>>() };
  const cand = (lemma: string, morph: string, extra: Partial<WordCandidate> = {}): WordCandidate => ({ lemma: nfc(lemma), morph, support: 1, share: 1, via: ['rule: an ending'], ...extra });
  const shown = (cs: ReadonlyArray<{ lemma: string; morph: string }>): string[] => cs.map((c) => `${c.lemma} ${c.morph}`);
  const named = { capital: () => true };
  const listed = (form: string, candidates: WordCandidate[], extra: Parameters<typeof completeReadings>[4] = named): string[] => {
    const word: PendingWord = { ref: 'x', candidates, notes: candidates.length ? ['not in the New Testament: for the parser'] : [NOTE_NO_CANDIDATE] };
    return shown(completeReadings([word], () => nfc(form), undefined, parser, extra)[0].candidates);
  };
  const morpheusOf = (lemma: string, morph: string): WordCandidate => cand(lemma, morph, { support: 0, share: 0, source: 'morpheus', beside: true });

  it('gives a plural place name its cases under its neuter plural: Γαλγάλοις (1Sa.13:4#26) is a dative plural and Γαλγάλων (13:15#7) a genitive plural of Γάλγαλα, not a nominative singular', () => {
    expect(shown(formNameReadings(nfc('Γαλγάλοις')))).toEqual([nfc('Γάλγαλα N-DPN')]);
    expect(shown(formNameReadings(nfc('Γαλγάλων')))).toEqual([nfc('Γάλγαλα N-GPN')]);
    expect(listed('Γαλγάλοις', [])).toEqual([nfc('Γάλγαλα N-DPN')]);
    expect(listed('Γαλγάλων', [])).toEqual([nfc('Γάλγαλα N-GPN')]);
    // a verb's -ων or a participle's is not read so (the circumflex genitive of a people, Θαιμανῶν, is: mw-u2w5klk.510)
    expect(shown(formNameReadings(nfc('Θαιμανῶν')))).toEqual([nfc('Θαιμανός N-GPM')]);
    expect(formNameReadings(nfc('Ἀγαθῶν'))).toEqual([]);
    expect(listed('γαλγάλων', [])).toEqual([]);
  });

  it('gives the peoples in -αῖος their plural: Φερεζαῖοι, Φερεζαίων, Εὑαίων, Φερεζαίοις, Φερεζαίους are cases of the lemma in -αῖος', () => {
    const want: Array<[string, string[]]> = [
      ['Φερεζαῖοι', ['Φερεζαῖος N-NPM', 'Φερεζαῖος N-VPM']],
      ['Φερεζαίων', ['Φερεζαῖος N-GPM']],
      ['Εὑαίων', ['Εὑαῖος N-GPM']],
      ['Φερεζαίοις', ['Φερεζαῖος N-DPM']],
      ['Φερεζαίους', ['Φερεζαῖος N-APM']],
    ];
    for (const [form, readings] of want) expect(shown(formNameReadings(nfc(form))), form).toEqual(readings.map(nfc));
  });

  it('reads a two-letter name that ends in a consonant: Ὤγ (Deu.3:11#3) and Ὢγ, the lemma with the acute, in every case of every gender; not a vowel’s word (Ὤ, Ἆ) or a verb’s -ν (Ὢν)', () => {
    expect(formNameLemma(nfc('Ὤγ'))).toBe(nfc('Ὤγ'));
    expect(formNameLemma(nfc('Ὢγ'))).toBe(nfc('Ὤγ'));
    expect(formNameLemma(nfc('Ὣρ'))).toBe(nfc('Ὥρ'));
    for (const form of ['Ὤγ', 'Ὢγ']) {
      expect(formNameReadings(nfc(form)).length, form).toBe(15);
      expect(formNameReadings(nfc(form)).every((c) => c.lemma === nfc('Ὤγ'))).toBe(true);
    }
    for (const form of ['Ὤ', 'Ὢ', 'Ἆ', 'Ὢν', 'Ἦς', 'Ἐν']) expect(formNameLemma(nfc(form)), form).toBeUndefined();
    expect(formNameReadings(nfc('Ἦς'))).toEqual([]);
  });

  it('offers a name in -ς that Morpheus reads as a name its other cases beside the nominative Morpheus gives: Καδής (Deu.9:23#7) is κάδος and Καδής N-NSM, and also Καδής N-GSF', () => {
    const have = [cand('κάδος', 'N-NSM'), morpheusOf('Καδής', 'N-NSM')];
    const got = listed('Καδὴς', have);
    expect(got).toEqual(expect.arrayContaining([nfc('Καδής N-GSF'), nfc('Καδής N-DSF'), nfc('Καδής N-ASM')]));
    expect(got.filter((c) => c === nfc('Καδής N-NSM'))).toHaveLength(1);
    expect(shown(nameBesideMorpheus(nfc('Καδὴς'), have.slice(1)))).toContain(nfc('Καδής N-GSF'));
    // a name Morpheus has under another capital lemma (Λυδός for Λυδοί) is still left alone
    expect(nameBesideMorpheus(nfc('Λυδοὶ'), [cand('Λυδός', 'N-NPM')])).toEqual([]);
  });

  it('offers a name in -ης with the acute before its last syllable the cases Greek does not decline: Κάδης (Deu.33:2#19, Jdg.4:6#11, Jos.20:7#4) is a feminine genitive and accusative too, beside its nominative', () => {
    const got = shown(formNameReadings(nfc('Κάδης')));
    expect(got).toEqual(expect.arrayContaining([nfc('Κάδης N-NSM'), nfc('Κάδης N-NSF'), nfc('Κάδης N-GSF'), nfc('Κάδης N-DSF'), nfc('Κάδης N-ASF')]));
    expect(listed('Κάδης', [])).toEqual(expect.arrayContaining([nfc('Κάδης N-GSF'), nfc('Κάδης N-ASF')]));
    // the circumflex of a Greek name (Μωσῆς, Μωϋσῆς) is declined as Greek is: no feminine genitive
    expect(shown(formNameReadings(nfc('Μωϋσῆς')))).not.toContain(nfc('Μωϋσῆς N-GSF'));
  });

  it('offers a name in -ές, -ύς or -άς with the acute that Swete writes in the genitive, dative and accusative with the nominative\'s letters its other cases: Φεινεές (1Sa.1:3#33), Βαιθσάμυς (1Sa.6:9#10), Ἰωάς (Jdg.6:11#15) (story mw-u2w5klk.523)', () => {
    for (const form of ['Φεινεὲς', 'Φινεές', 'Βαιθσάμυς', 'Ἰωὰς', 'Ἰωάς']) {
      const got = shown(formNameReadings(nfc(form)));
      const lemma = nfc(form.normalize('NFD').replace(/\u0300/g, '\u0301'));
      expect(got, form).toEqual(expect.arrayContaining([nfc(`${lemma} N-NSM`), nfc(`${lemma} N-GSM`), nfc(`${lemma} N-DSM`), nfc(`${lemma} N-ASM`), nfc(`${lemma} N-GSF`), nfc(`${lemma} N-DSF`), nfc(`${lemma} N-ASF`)]));
    }
    // a circumflex or an unaccented ending is not an indeclinable name's: Μωϋσῆς is declined as Greek is; a -ες or -ας with no acute on the last syllable and a -ας with its acute earlier (Ἀνδρέας) are not read here
    for (const form of ['Μωϋσῆς', 'Ἀνδρέας', 'Δαυίδες', 'Ἰωνᾶς']) expect(shown(formNameReadings(nfc(form))), form).not.toContain(nfc(`${form} N-GSF`));
  });

  it('offers a name a lexicon reads as a common word the name beside it: Λεία (Gen.33:7#3), Λείαν (33:1#24), Λείᾳ (46:18#7) are λεῖος and λεία, and Λεία N-NSF, N-ASF, N-DSF', () => {
    const base = [cand('λεῖος', 'A-NSF'), morpheusOf('λεία', 'N-NSF'), morpheusOf('λεία', 'N-VSF')];
    expect(listed('Λεία', base)).toContain(nfc('Λεία N-NSF'));
    expect(listed('Λείαν', [cand('λεῖος', 'A-ASF'), morpheusOf('λεία', 'N-ASF')])).toContain(nfc('Λεία N-ASF'));
    expect(listed('Λείᾳ', [cand('λεῖος', 'A-DSF'), morpheusOf('λεία', 'N-DSF')])).toContain(nfc('Λεία N-DSF'));
    // the common reading is kept and the name is beside it, never settling
    const word: PendingWord = { ref: 'x', candidates: base, notes: [] };
    const got = completeReadings([word], () => nfc('Λεία'), undefined, parser, named)[0].candidates;
    expect(got.find((c) => c.lemma === nfc('λεῖος'))?.beside).toBeUndefined();
    expect(got.find((c) => c.lemma === nfc('Λεία') && c.morph === 'N-NSF')).toMatchObject({ beside: true, source: 'form' });
    // not at the start of a clause or in a word Swete writes in lower case too, and not for a verb
    expect(listed('Λεία', base, { capital: () => false })).not.toContain(nfc('Λεία N-NSF'));
    expect(listed('Λεία', base, { capital: () => true, lowerCase: () => true })).not.toContain(nfc('Λεία N-NSF'));
    expect(listed('Ἀναστάσα', [cand('ἀνίστημι', 'V-AAP-NSF')])).toEqual([nfc('ἀνίστημι V-AAP-NSF')]);
  });

  it('offers a name the lexicon gives in one gender its other one: Ἅνναν (1Sa.1:5#15) is Ἄννας N-ASM and Ἄννα N-ASF', () => {
    const have = [cand('Ἄννας', 'N-ASM', { support: 1 })];
    expect(listed('Ἅνναν', have)).toEqual(expect.arrayContaining([nfc('Ἄννας N-ASM'), nfc('Ἄννα N-ASF')]));
    expect(shown(nameOtherGender(nfc('Ἅνναν'), have))).toEqual([nfc('Ἄννα N-ASF')]);
    // and the other way, and in the dative
    expect(shown(nameOtherGender(nfc('Ἅνναν'), [cand('Ἄννα', 'N-ASF')]))).toEqual([nfc('Ἄννας N-ASM')]);
    expect(shown(nameOtherGender(nfc('Ἅννᾳ'), [cand('Ἄννας', 'N-DSM')]))).toEqual([nfc('Ἄννα N-DSF')]);
    // a case the two genders do not share, a lemma of another stem, and a word in lower case are left alone
    expect(nameOtherGender(nfc('Ἄννου'), [cand('Ἄννας', 'N-GSM')])).toEqual([]);
    expect(nameOtherGender(nfc('Ἅνναν'), [cand('Σαούλ', 'N-ASM')])).toEqual([]);
    expect(listed('Ἅνναν', have, { capital: () => false })).not.toContain(nfc('Ἄννα N-ASF'));
  });
});

// The capitalised forms of the 39 books that still had no candidate after mw-u2w5klk.438 (story mw-u2w5klk.510): Hebrew names whose ending formNameLemma did not read, and Greek-declined cases formNameReadings did not.
describe('the name rule: the endings .438 left out (mw-u2w5klk.510)', () => {
  const shown = (cs: ReadonlyArray<{ lemma: string; morph: string }>): string[] => cs.map((c) => `${c.lemma} ${c.morph}`);

  it('reads a Hebrew name by its ending as its own lemma: -όσθε, -ίν, -ούν, an accented -ε or -έν, -άιν, -αῖν, -άι', () => {
    const own: Array<[string, string]> = [
      ['Μεμφιβόσθε', 'Μεμφιβόσθε'], // 2Sa.3:7#10
      ['Ἰεβόσθε', 'Ἰεβόσθε'], // 2Sa.2:8#10
      ['Ἰεβόσθαι', 'Ἰεβόσθαι'], // 2Sa.2:12#9
      ['Ἀστὶν', 'Ἀστίν'], // Est.1:9#2
      ['Ἀστίν', 'Ἀστίν'], // Est.1:13#9
      ['Ἀχειρὲ', 'Ἀχειρέ'], // Num.1:15#3
      ['Σομὲ', 'Σομέ'], // Gen.36:13#7
      ['Μοζέ', 'Μοζέ'],
      ['Ἁσουφέ', 'Ἁσουφέ'],
      ['Σεμὲν', 'Σεμέν'], // 1Ch.4:17#17
      ['Θαεσθέν', 'Θαεσθέν'],
      ['Ἰερεμὶν', 'Ἰερεμίν'],
      ['Νεσταὶν', 'Νεσταίν'],
      ['Ἰουδίν', 'Ἰουδίν'],
      ['Ἰδιθούν', 'Ἰδιθούν'], // Psa.38:1#5
      ['Ἰακοὺν', 'Ἰακούν'],
      ['Μεσράιν', 'Μεσράιν'], // Gen.10:6#6
      ['Καρνάιν', 'Καρνάιν'],
      ['Ἐλεισαῖν', 'Ἐλεισαῖν'], // 2Ki.2:20#3
      ['Γεθθάι', 'Γεθθάι'], // 2Sa.4:3#6
      ['Σίν', 'Σίν'], // Exo.16:1#14, Deu.32:51#18 (mw-u2w5klk.524: the wilderness of Sin, read by the -ίν rule)
      ['Σὶν', 'Σίν'],
    ];
    for (const [form, lemma] of own) {
      expect(formNameLemma(nfc(form)), form).toBe(nfc(lemma));
      expect(formNameReadings(nfc(form)).length, form).toBe(15);
    }
  });

  it('does not read a Greek word of a like ending as a name: an aorist imperative (Ἀπελθέ), -οῦν, -εῖν, a verb in -όσθω, a vocative with the accent earlier', () => {
    for (const form of ['Ἀπελθέ', 'Λαβέ', 'Ἀπεκρίθη', 'Ἰκανούσθω', 'Ἀσεβέστατε', 'Ποιοῦν', 'Λύειν', 'Γενέσθαι', 'Ὁμολογῶν', 'Ἀγαθὸν']) expect(formNameLemma(nfc(form)), form).toBeUndefined();
  });

  it('reads the dative of a name in -ης that carries no circumflex: Παθούρῃ (Jer.51:15#31), Κορείτῃ (1Ch.9:31#12), Μαδιανείτῃ (Num.10:29#9)', () => {
    expect(shown(formNameReadings(nfc('Παθούρῃ')))).toEqual([nfc('Παθούρης N-DSM')]);
    expect(shown(formNameReadings(nfc('Κορείτῃ')))).toEqual([nfc('Κορείτης N-DSM')]);
    expect(shown(formNameReadings(nfc('Μαδιανείτῃ')))).toEqual([nfc('Μαδιανείτης N-DSM')]);
  });

  it('reads the accusative of a name in -ᾶς: Ὀρνᾶν (1Ch.21:21#5), and the genitive plural of a people in -ανός or -ηνός: Θαιμανῶν (1Ch.1:45#12), Ἁγαρηνῶν (1Ch.5:19#6)', () => {
    expect(shown(formNameReadings(nfc('Ὀρνᾶν')))).toEqual([nfc('Ὀρνᾶς N-ASM')]);
    expect(shown(formNameReadings(nfc('Θαιμανῶν')))).toEqual([nfc('Θαιμανός N-GPM')]);
    expect(shown(formNameReadings(nfc('Ἁγαρηνῶν')))).toEqual([nfc('Ἁγαρηνός N-GPM')]);
  });

  it('reads the letter names of Lamentations as Βήθ and Γίμελ are read, the form as the lemma in 15 readings: Ῥήχς (Lam.1:20#1), Ἄιν (1:16#1), Χσέν (1:21#1)', () => {
    for (const form of ['Ῥήχς', 'Ἄιν', 'Χσέν']) {
      expect(formNameReadings(nfc(form)).length, form).toBe(15);
      expect(new Set(formNameReadings(nfc(form)).map((c) => c.lemma)), form).toEqual(new Set([nfc(form)]));
    }
    // a Greek ς after a vowel or another consonant is still declined, not a letter name's
    expect(formNameLemma(nfc('Ἀνθρώπους'))).toBeUndefined();
    expect(formNameLemma(nfc('Ἄρχς'))).toBe(nfc('Ἄρχς'));
  });
});

describe('the aorist passive of λαμβάνω (λημφθ-) and the aorist in -οσαν (mw-u2w5klk.422, .427)', () => {
  const row = (n: number, lemma: string, pos: string): string => `G${9700 + n}\tG${9700 + n} =\tG${9700 + n}\t${lemma}\tx\t${pos}\tgloss\t`;
  const lexicon = readTbesg(
    [['λαμβάνω', 'G:V'], ['συλλαμβάνω', 'G:V'], ['ἀναλαμβάνω', 'G:V'], ['παραλαμβάνω', 'G:V'], ['συμπαραλαμβάνω', 'G:V'], ['λέγω', 'G:V'], ['ἔπω, ἐρῶ, εἶπον', 'G:V']].map(([l, p], i) => row(i, l, p)).join('\n'),
  );
  const parser = { lexicon, ntPos: new Map<string, Set<string>>() };
  const cand = (lemma: string, morph: string, support: number): WordCandidate => ({ lemma: nfc(lemma), morph, support, share: 1, via: ['rule: an ending'] });
  const listed = (form: string, candidates: WordCandidate[]): string[] => {
    const word: PendingWord = { ref: 'x', candidates, notes: candidates.length ? ['not in the New Testament: for the parser'] : [NOTE_NO_CANDIDATE] };
    return completeReadings([word], () => nfc(form), undefined, parser)[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
  };

  it('lists λαμβάνω V-API-3S for ἐλήμφθη and V-APN for λημφθῆναι, with no other candidate', () => {
    expect(listed('ἐλήμφθη', [])).toContain(nfc('λαμβάνω V-API-3S'));
    expect(listed('λημφθῆναι', [])).toContain(nfc('λαμβάνω V-APN'));
  });

  it('reads the other persons, the participle and the future of the stem, in the compounds too', () => {
    expect(listed('ἐλήμφθησαν', [])).toContain(nfc('λαμβάνω V-API-3P'));
    expect(listed('λημφθέντα', [])).toContain(nfc('λαμβάνω V-APP-ASM'));
    expect(listed('λημφθήσεται', [])).toContain(nfc('λαμβάνω V-FPI-3S'));
    expect(listed('συλλημφθήσεται', [])).toContain(nfc('συλλαμβάνω V-FPI-3S'));
    expect(listed('συνλημφθήτωσαν', [])).toContain(nfc('συλλαμβάνω V-APM-3P'));
    expect(listed('ἀνελήμφθη', [])).toContain(nfc('ἀναλαμβάνω V-API-3S'));
    expect(listed('παραλημφθήσεται', [])).toContain(nfc('παραλαμβάνω V-FPI-3S'));
    expect(listed('συνπαραλημφθῇς', [])).toContain(nfc('συμπαραλαμβάνω V-APS-2S'));
  });

  it('offers nothing of λαμβάνω for a form that merely contains the letters, or a verb the lexicon lacks', () => {
    expect(listed('προλημφθῇ', [])).toEqual([]);
  });

  it('ranks the second aorist reading of a form in -οσαν ahead of the ending rules\' junk verb: εἴποσαν is εἶπον V-2AAI-3P, then ἐπόζω (Rut.4:11#2, #14)', () => {
    const got = listed('εἴποσαν', [cand('ἐπόζω', 'V-AAI-3P', 32), cand('ἔπω, ἐρῶ, εἶπον', 'V-2AAI-3P', 6)]);
    expect(got).toEqual([nfc('ἔπω, ἐρῶ, εἶπον V-2AAI-3P'), nfc('ἐπόζω V-AAI-3P')]);
    // a form not in -οσαν keeps the order of its support
    expect(listed('ἔλεγον', [cand('λέγω', 'V-IAI-3P', 30), cand('ἔπω, ἐρῶ, εἶπον', 'V-2AAI-3P', 6)])[0]).toBe(nfc('λέγω V-IAI-3P'));
  });

  it('ranks Morpheus\'s first aorist reading of a form in -οσαν ahead of the nouns the ending rules guess: ὤμοσαν is ὄμνυμι V-AAI-3P, then ὠμός and ὦμος (Gen.21:31#13)', () => {
    const got = listed('ὤμοσαν', [cand('ὠμός', 'N-ASM', 1), cand('ὦμος', 'N-ASM', 1), { ...cand('ὄμνυμι', 'V-AAI-3P', 0), source: 'morpheus', via: ['Morpheus: the second method, a build tool'] }]);
    expect(got[0]).toBe(nfc('ὄμνυμι V-AAI-3P'));
    expect(got).toHaveLength(3);
    // a Morpheus reading of another shape keeps its place
    expect(listed('ὠμός', [cand('ὠμός', 'N-NSM', 1), { ...cand('ὄμνυμι', 'V-AAI-3P', 0), source: 'morpheus' }])[0]).toBe(nfc('ὠμός N-NSM'));
  });
});

describe('the third plural in -οσαν of a compound the parser and the New Testament lack (mw-u2w5klk.539, folds .534, .535, .536)', () => {
  const row = (n: number, lemma: string, pos: string): string => `G${9800 + n}\tG${9800 + n} =\tG${9800 + n}\t${lemma}\tx\t${pos}\tgloss\t`;
  const lexicon = readTbesg(
    [['παρεμβάλλω', 'G:V'], ['βάλλω', 'G:V'], ['ἐκδίδωμι', 'G:V'], ['δίδωμι', 'G:V'], ['ἐπιτρέχω', 'G:V'], ['τρέχω', 'G:V'], ['κατεσθίω', 'G:V'], ['ἐσθίω', 'G:V'], ['ῥίπτω', 'G:V'], ['ἐκρίπτω', 'G:V']].map(([l, p], i) => row(i, l, p)).join('\n'),
  );
  const parser = { lexicon, ntPos: new Map<string, Set<string>>() };
  const listed = (form: string): string[] => {
    const word: PendingWord = { ref: 'x', candidates: [], notes: [NOTE_NO_CANDIDATE] };
    return completeReadings([word], () => nfc(form), undefined, parser)[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
  };

  it('reads παρενεβάλοσαν as παρεμβάλλω V-2AAI-3P: the prefix παρεν- is assimilated and the augment stands between it and the stem (Exo.17:1#18)', () => {
    expect(listed('παρενεβάλοσαν')).toContain(nfc('παρεμβάλλω V-2AAI-3P'));
  });

  it('reads ἐχέδοσαν as ἐκδίδωμι V-2AAI-3P: ἐχ- is ἐκ- before the augment, and the stem is δο- with -σαν (2Ki.12:11#17)', () => {
    expect(listed('ἐχέδοσαν')).toContain(nfc('ἐκδίδωμι V-2AAI-3P'));
  });

  it('reads ἐπεδράμοσαν as ἐπιτρέχω V-2AAI-3P: δραμ- is the second aorist stem of τρέχω, and the prefix ἐπι- lost its vowel to the augment (Pss.13:3#2)', () => {
    expect(listed('ἐπεδράμοσαν')).toContain(nfc('ἐπιτρέχω V-2AAI-3P'));
  });

  it('reads κατέσθοσαν as κατεσθίω (1En.7:3#2) and the unaugmented ὑπερίπτοσαν, ὑπερρίπτω with one ρ, as the imperfect of ῥίπτω the lexicon has (4Ma.6:25#7)', () => {
    expect(listed('κατέσθοσαν')).toContain(nfc('κατεσθίω V-IAI-3P'));
    expect(listed('ὑπερίπτοσαν')).toContain(nfc('ῥίπτω V-IAI-3P'));
  });

  it('reads the simple verb too (ἔδοσαν, ἔβαλοσαν), and offers nothing for a word that only ends so (λόγοσαν, ἀπόδοσαν of a verb the lexicon lacks)', () => {
    expect(listed('ἔδοσαν')).toContain(nfc('δίδωμι V-2AAI-3P'));
    expect(listed('ἔβαλοσαν')).toContain(nfc('βάλλω V-2AAI-3P'));
    expect(listed('λόγοσαν')).toEqual([]);
    expect(listed('ἀπέδοσαν')).toEqual([]);
  });
});

// A name read by its ending is offered its oblique cases and its gender (story mw-u2w5klk.843, a fold of .670 .819 .838; the readings of one shared function, scripts/lxx/parser.ts `indeclinableSReadings`
// and the -ον branch of `declinedNameReadings`): a name in -ῆς or -ις with an earlier accent, in -ός, a genitive in -ον and a neuter in -ιον had one case only.
describe('a name read by its ending is offered more than one case (mw-u2w5klk.843)', () => {
  const readings = (form: string): string[] => formNameReadings(nfc(form)).map((c) => `${c.lemma} ${c.morph}`);

  it('reads Φαθωρῆς (Eze.29:14#12, 30:14#4) in the genitive too, beside its nominative', () => {
    const got = readings('Φαθωρῆς');
    expect(got).toContain(nfc('Φαθωρῆς N-GSF'));
    expect(got).toContain(nfc('Φαθωρῆς N-NSM'));
  });

  it('reads Τάφναις (Eze.30:18#3), a name in -ις with the accent earlier, in the genitive, dative and accusative', () => {
    const got = readings('Τάφναις');
    for (const morph of ['N-NSF', 'N-GSF', 'N-DSF', 'N-ASF']) expect(got, morph).toContain(nfc(`Τάφναις ${morph}`));
  });

  it('reads Φορός (Ezr.10:25#6), a name in -ός, as a masculine genitive too', () => {
    expect(readings('Φορός')).toContain(nfc('Φορός N-GSM'));
  });

  it('lists Φορός beside the common noun φόρος: the name is no reading Morpheus gave, so it is added', () => {
    const word: PendingWord = { ref: 'Ezr.10:25#6', candidates: [{ lemma: nfc('φόρος'), morph: 'N-NSM', support: 0, share: 0, via: ['rule'] }], notes: [] };
    const parser = { lexicon: readTbesg(''), ntPos: new Map<string, Set<string>>() };
    const got = completeReadings([word], () => nfc('Φορός'), undefined, parser, { capital: () => true })[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
    expect(got).toContain(nfc('Φορός N-GSM'));
  });

  it('reads Σεδεκίον (Jer.26:1#4) as the genitive of Σεδεκίας as well as the accusative of Σεδεκίος', () => {
    const got = readings('Σεδεκίον');
    expect(got).toContain(nfc('Σεδεκίας N-GSM'));
    expect(got).toContain(nfc('Σεδεκίος N-ASM'));
  });

  it('reads Καρμήλιον (2Ki.2:25#8, 4:25#15: τὸ ὄρος τὸ Καρμήλιον) as a neuter, the form its own lemma', () => {
    const got = readings('Καρμήλιον');
    for (const morph of ['N-NSN', 'N-ASN']) expect(got, morph).toContain(nfc(`Καρμήλιον ${morph}`));
  });

  it('keeps the feminine in -εῖσα (Βαιθσαρεῖσα, 2Ki.4:42#5) in the genitive and the genitive of Ὀχοζείου (2Ki.1:3#15) under its masculine in -ίας', () => {
    const word: PendingWord = { ref: 'x', candidates: [], notes: [NOTE_NO_CANDIDATE] };
    const parser = { lexicon: readTbesg(''), ntPos: new Map<string, Set<string>>() };
    const listed = completeReadings([word], () => nfc('Βαιθσαρεῖσα'), undefined, parser, { capital: () => true })[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
    expect(listed).toContain(nfc('Βαιθσαρεῖσα N-GSF'));
    expect(readings('Ὀχοζείου')).toContain(nfc('Ὀχοζείας N-GSM'));
  });

  it('lists the name in -ίας or -είας before the -ιος or -εῖος of the same genitive or dative (story mw-u2w5klk.981: Ὀχοζείου, 2Ki.1:3#15; Ναθανίου, Ἀζαρίου)', () => {
    for (const [form, first, second] of [['Ὀχοζείου', 'Ὀχοζείας N-GSM', 'Ὀχοζεῖος N-GSM'], ['Ναθανίου', 'Ναθανίας N-GSM', 'Ναθανίος N-GSM'], ['Ἀζαρίου', 'Ἀζαρίας N-GSM', 'Ἀζαρίος N-GSM'], ['Ἀζαρίῳ', 'Ἀζαρίας N-DSM', 'Ἀζαρίος N-DSM']]) {
      expect(readings(form), form).toEqual([nfc(first), nfc(second)]);
    }
  });

  it('adds nothing to a lower-case word, to a verb in -ον, or to a Greek name that declines in -ης with its accent on the ending', () => {
    expect(readings('φόρος')).toEqual([]);
    expect(readings('Ἔλαβον')).not.toContain(nfc('Ἔλαβον N-NSN'));
    expect(readings('Μωσῆς')).not.toContain(nfc('Μωσῆς N-ASF'));
    expect(readings('Μωσῆς')).not.toContain(nfc('Μωσῆς N-DSF'));
  });
});

describe('the spellings of names one letter from a form (mw-u2w5klk.815)', () => {
  const names = { spelling: new Map([['ισραηλ', [{ lemma: nfc('Ἰσραήλ'), genders: ['M'] }]], ['σαλα', [{ lemma: nfc('Σαλά'), genders: ['M'] }]], ['βαλακ', [{ lemma: nfc('Βαλάκ'), genders: ['M'] }]]]), lemma: new Map() };

  it('lists a swap of the last letter first, then another swap, then a letter dropped or added, by the letters without accents', () => {
    expect(nearNameSpellings(nfc('Ἰσραὴγ'), names)).toEqual(['ισραηλ']);
    expect(nearNameSpellings(nfc('Βάλα'), names)).toEqual(['σαλα', 'βαλακ']);
    expect(nearNameSpellings(nfc('Σαλά͂ς'), names)).toEqual(['σαλα']);
  });

  it('lists none for a form that spells a name, one two letters away, or a word in lower case', () => {
    expect(nearNameSpellings(nfc('Σαλά'), names)).toEqual([]);
    expect(nearNameSpellings(nfc('Ἰσρεὴδ'), names)).toEqual([]);
    expect(nearNameSpellings(nfc('ἰσραὴγ'), names)).toEqual([]);
  });
});
