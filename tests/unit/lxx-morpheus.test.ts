// The Septuagint derivation's second method on the words with no candidate (scripts/lxx/morpheus.ts, derive.ts, release.ts, report.ts;
// docs/lxx-derivation.md, 'Morpheus'; story mw-u2w5klk.6): Perseus' Morpheus run from its Docker image, its analyses mapped to TAGNT's codes, kept in a
// git-ignored cache and added to derive.ts as candidates. Never the network, never Docker: tests/fixtures/lxx/morpheus-sample.tsv stands for Morpheus's
// output on the seven forms of the Gen 1 and Ps 22 fixtures that have no candidate (see its header: CAPTURED from the real image, story mw-u2w5klk.14).
// The raw strings of the mapping tests are real output too, from the same run's sweep over the 60 books.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';
import { NOTE_BESIDE, NOTE_NO_CANDIDATE, NOTE_MORPHEUS_BESIDE, NOTE_MORPHEUS_OVER, NOTE_THIN, isDerived, runDerive, weighMorpheus, type BookResult, type DeriveInput, type WordCandidate } from '../../scripts/lxx/derive';
import {
  MORPHEUS,
  dockerEngine,
  ensureCache,
  formOf,
  fromBeta,
  mapAnalysis,
  morpheusKey,
  parseAnalysis,
  parseCache,
  parseCruncher,
  toBeta,
  unmappedWhy,
  voicesOf,
  cacheText,
  morpheusCacheFile,
  MAPPING_VERSION,
  MORPHEUS_LEMMAS,
  type MorpheusEngine,
} from '../../scripts/lxx/morpheus';
import { completeReadings, NOTE_COMPLETED } from '../../scripts/lxx/complete';
import { isThinLone, parse, trainParser } from '../../scripts/lxx/parser';
import { readTbesg } from '../../scripts/lxx/tbesg';
import type { TagntRow } from '../../scripts/lxx/tagnt';
import { applyChoices, readChoices } from '../../scripts/lxx/choices';
import { morpheusCounts, runRelease } from '../../scripts/lxx/release';
import { runReport } from '../../scripts/lxx/report';
import { keyOf } from '../../scripts/lxx/swete';
import { checkKnown, coverageOf, crunchForms, offeredRight, verdictOf } from '../../scripts/lxx/morpheus-check';

const FIXTURES = 'tests/fixtures/lxx';
const tagnt = [readFileSync(join(FIXTURES, 'tagnt-slice.tsv'), 'utf8')];
const tbesg = readFileSync(join(FIXTURES, 'tbesg-slice.txt'), 'utf8');
function swete(file: string): DeriveInput {
  const [versification, words] = readFileSync(join(FIXTURES, file), 'utf8').split('\n\n');
  return { versification, words, tagnt, tbesg };
}
const GEN_1 = swete('swete-gen-1.csv');
const PSA_22 = swete('swete-psa-22.csv');

const tmpDirs: string[] = [];
const tmp = (): string => {
  const dir = mkdtempSync(join(tmpdir(), 'lampas-morpheus-'));
  tmpDirs.push(dir);
  return dir;
};
afterAll(() => tmpDirs.forEach((dir) => rmSync(dir, { recursive: true, force: true })), HOOK_TIMEOUT_MS);

const nfc = (s: string): string => s.normalize('NFC');

/** The sample file: Greek form -> the <NL> segments, with ⇥ read as a tab. */
const SAMPLE = new Map(
  readFileSync(join(FIXTURES, 'morpheus-sample.tsv'), 'utf8')
    .split('\n')
    .filter((l) => l && !l.startsWith('#'))
    .map((l): [string, string] => {
      const [form, segments = ''] = l.split('\t');
      return [toBeta(nfc(form))!, segments.replaceAll('⇥', '\t')];
    }),
);
const SEVEN = ['Γενηθήτωσαν', 'ζωσῶν', 'ἐξέθρεψεν', 'αὐταί', 'ἐλίπανας', 'καταδιώξεται', 'μακρότητα'];

/** Morpheus as the sample file has it: for each beta-code line, the line and the segments (none for a form the file does not give). */
function fakeEngine(calls: string[][] = []): MorpheusEngine {
  return {
    unavailable: () => undefined,
    crunch(forms) {
      calls.push([...forms]);
      // the real cruncher prints a form it does not know on standard error only: no echo line
      return forms.map((f) => (SAMPLE.get(f) ? `${f}\n${SAMPLE.get(f)}\n` : '')).join('');
    },
  };
}

describe('beta code, the letters Morpheus reads and writes', () => {
  it('writes Greek as Perseus beta code: breathing, then accent, then iota subscript, a capital after a star', () => {
    expect(toBeta('ἐξέθρεψεν')).toBe('e)ce/qreyen');
    expect(toBeta('Γενηθήτωσαν')).toBe('*genhqh/twsan');
    expect(toBeta('Ἀρταξέρξης')).toBe('*)artace/rchs');
    expect(toBeta('τῷ')).toBe('tw=|');
    expect(toBeta('ἅγιος')).toBe('a(/gios');
    expect(toBeta('Ἄβελ')).toBe('*)/abel');
  });

  it('reads beta code back as NFC Greek with a final sigma, dropping the marks of quantity and a homograph number', () => {
    expect(fromBeta('gi/gnomai')).toBe(nfc('γίγνομαι'));
    expect(fromBeta('a)/nqrwpos')).toBe(nfc('ἄνθρωπος'));
    expect(fromBeta('*da_rei_/ou')).toBe(nfc('Δαρείου'));
    expect(fromBeta('pa/reimi1')).toBe(nfc('πάρειμι'));
    expect(fromBeta('tw=|')).toBe(nfc('τῷ'));
    expect(fromBeta('*)abraa/m')).toBe(nfc('Ἀβραάμ'));
  });

  it('round-trips a word, whatever its accent', () => {
    for (const w of ['λόγος', 'ἐξέθρεψεν', 'ᾠδή', 'Ἰησοῦς', 'ὑπάρχω', 'μακρότης']) expect(fromBeta(toBeta(nfc(w))!)).toBe(nfc(w));
  });

  it('keys a form as the look-up does (an enclitic’s second accent dropped, grave read as acute), keeping a capital that begins a word with lower case', () => {
    expect(morpheusKey('ἐξέθρεψέν')).toBe(nfc('ἐξέθρεψεν'));
    expect(morpheusKey('Γενηθήτωσαν')).toBe(nfc('Γενηθήτωσαν'));
    expect(morpheusKey('ΕΝ')).toBe('εν');
    expect(morpheusKey('[τοῖ]ς')).toBe(keyOf('τοῖς'));
  });
});

describe('the output of Morpheus (cruncher -S), as its own test/fixture.json shows it', () => {
  it('reads an echo line and the <NL> segments after it, one entry for each form it echoes', () => {
    const out = '*darei/ou\n<NL>N *da_rei_/ou,*darei=os  masc gen sg\t\t\tos_ou</NL>\nne/os\n<NL>N ne/os  masc nom comp sg\t\t\tos_h_on</NL><NL>N ne/os  masc nom comp sg\tattic\t\tos_on</NL>\n';
    const entries = parseCruncher(out);
    expect(entries.map((e) => [e.input, e.raws.length])).toEqual([
      ['*darei/ou', 1],
      ['ne/os', 2],
    ]);
    expect(entries[0].raws[0]).toEqual({ pos: 'N', lemma: '*darei=os', features: 'masc gen sg', dialects: '', flags: '', classes: 'os_ou' });
    expect(entries[1].raws[1].dialects).toBe('attic');
  });

  it('a form the real image does not know has no echo line (it is said on standard error): with the inputs it is an entry with no readings, where it was asked', () => {
    const out = '*darei/ou\n<NL>N *da_rei_/ou,*darei=os  masc gen sg\t\t\tos_ou</NL>\nne/os\n<NL>N ne/os  masc nom comp sg\t\t\tos_h_on</NL>\n';
    const entries = parseCruncher(out, ['zws~n', '*darei/ou', 'lingua', 'ne/os', 'xyz']);
    expect(entries.map((e) => [e.input, e.raws.length])).toEqual([
      ['zws~n', 0],
      ['*darei/ou', 1],
      ['lingua', 0],
      ['ne/os', 1],
      ['xyz', 0],
    ]);
    expect(parseCruncher('', ['a', 'b']).map((e) => e.raws.length)).toEqual([0, 0]);
  });

  it('splits a segment into its part of speech, last lemma, features, dialects, flags and classes', () => {
    expect(parseAnalysis('N kai/,kai/ \t\tindeclform\tconj')).toEqual({ pos: 'N', lemma: 'kai/', features: '', dialects: '', flags: 'indeclform', classes: 'conj' });
    expect(parseAnalysis('V a)sqene/w  imperf ind act 3rd sg\tattic epic ionic\tcontr\tew_pr,ew_denom')).toEqual({
      pos: 'V',
      lemma: 'a)sqene/w',
      features: 'imperf ind act 3rd sg',
      dialects: 'attic epic ionic',
      flags: 'contr',
      classes: 'ew_pr,ew_denom',
    });
    expect(parseAnalysis('not an analysis')).toBeUndefined();
  });

  it('refuses output that echoes a form it was not given, or in another order', () => {
    expect(() => parseCruncher('a\nb\n', ['a'])).toThrow(/answered 'b' where it was not asked/);
    expect(() => parseCruncher('a\n', ['b'])).toThrow(/answered 'a' where it was not asked/);
    expect(() => parseCruncher('b\na\n', ['a', 'b'])).toThrow(/out of order/);
  });
});

describe('the mapping to TAGNT’s codes: one reading to one code, or unmapped', () => {
  const codes = (segment: string): string[] | 'unmapped' => {
    const raw = parseAnalysis(segment.replaceAll('⇥', '\t'))!;
    const mapped = mapAnalysis(raw);
    return mapped ? mapped.map((m) => `${m.lemma}/${m.code}`) : 'unmapped';
  };

  it('verb, finite: tense, voice and mood letters, person and number', () => {
    expect(codes('V bio/w  pres imperat act 2nd sg⇥⇥contr⇥ow_pr,ow_denom')).toEqual(['βιόω/V-PAM-2S']);
    expect(codes('V a)sqene/w  imperf ind act 3rd sg⇥attic epic ionic⇥contr⇥ew_pr,ew_denom')).toEqual(['ἀσθενέω/V-IAI-3S']);
    expect(codes('V gi/gnomai  pres ind mp 3rd pl⇥⇥pres_redupl⇥w_stem,reg_conj')).toEqual(['γίγνομαι/V-PNI-3P']);
    expect(codes('V bou/lomai  fut subj mid 1st sg⇥⇥⇥w_stem,nw')).toEqual(['βούλομαι/V-FMS-1S', 'βούλομαι/V-FDS-1S']);
    expect(codes('V lu/w  pres opt act 3rd pl⇥⇥⇥w_stem')).toEqual(['λύω/V-PAO-3P']);
  });

  it('verb, aorist: first or second by the ending table, passive by aor_pass; with no table that says, unmapped', () => {
    expect(codes('V e)ktre/fw  aor ind act 3rd sg⇥⇥⇥w_stem,aor1')).toEqual(['ἐκτρέφω/V-AAI-3S']);
    expect(codes('V ba/llw  aor ind act 3rd sg⇥⇥⇥w_stem,aor2')).toEqual(['βάλλω/V-2AAI-3S']);
    expect(codes('V genhqh/twsan,gi/gnomai  aor imperat pass 3rd pl⇥attic⇥⇥aor_pass,e_stem')).toEqual(['γίγνομαι/V-APM-3P', 'γίγνομαι/V-AOM-3P']);
    expect(codes('V fai/nw  aor ind pass 3rd sg⇥⇥⇥w_stem,aor2_pass')).toEqual(['φαίνω/V-2API-3S']);
    expect(codes('V i)a_/swntai,i)a/omai  aor subj mp 3rd pl⇥attic⇥⇥aor1,aw_denom')).toEqual(['ἰάομαι/V-ADS-3P', 'ἰάομαι/V-AOS-3P']);
    // an athematic aorist is TAGNT's second aorist (mw-u2w5klk.287); it was unmapped before
    expect(codes('V pari/hmi  aor inf act⇥⇥⇥ath_secondary')).toEqual([nfc('παρίημι/V-2AAN')]);
  });

  it('the aorist passive imperative second plural: Morpheus prints -θητε only as an unaugmented Ionic indicative, and it is the imperative too (πορεύθητε, 1Sa.9:3#25, 29:10#48; mw-u2w5klk.405, .412)', () => {
    // the real cruncher, `bin/cruncher -S` on poreu/qhte, lu/qhte and lu/qhti (the -θητι form is printed as the imperative it is)
    const poreuqhte = 'V poreu/w  aor ind pass 2nd pl⇥homeric ionic⇥unaugmented⇥aor_pass,euw';
    const mapped = (segment: string, form?: string) => mapAnalysis(parseAnalysis(segment.replaceAll('⇥', '\t'))!, form)?.map((m) => `${m.lemma}/${m.code}`) ?? 'unmapped';
    // a deponent: its aorist passive imperative is TAGNT's P or O
    expect(mapped(poreuqhte, 'πορεύθητε')).toEqual([nfc('πορεύομαι/V-APM-2P'), nfc('πορεύομαι/V-AOM-2P')]);
    // any other verb: P only
    expect(mapped('V lu/w  aor ind pass 2nd pl⇥homeric ionic⇥unaugmented⇥aor_pass,reg_conj', 'λύθητε')).toEqual([nfc('λύω/V-APM-2P')]);
    // an unaugmented indicative that is not a -θητε form is still left out
    expect(mapped('V lu/w  aor ind act 2nd pl⇥homeric ionic⇥unaugmented⇥aor1,reg_conj', 'λύσατε')).toBe('unmapped');
    expect(mapped('V lu/w  aor ind pass 3rd pl⇥homeric ionic⇥unaugmented⇥aor_pass,reg_conj', 'λύθησαν')).toBe('unmapped');
    expect(mapped('V lu/w  aor imperat pass 2nd sg⇥⇥⇥aor_pass,reg_conj', 'λύθητι')).toEqual([nfc('λύω/V-APM-2S')]);
  });

  it('the unaugmented -θητε reading is the imperative of the form\'s own verb only: ἐπορεύθητε is not the imperative of ἐφορεύω (1Sa.9:3; mw-u2w5klk.436)', () => {
    const mapped = (segment: string, form?: string) => mapAnalysis(parseAnalysis(segment.replaceAll('⇥', '\t'))!, form)?.map((m) => `${m.lemma}/${m.code}`) ?? 'unmapped';
    // the real cruncher gives ἐπορεύθητε, besides πορεύομαι's augmented indicative, ἐφορεύω's unaugmented one: its stem begins ἐφ-, the form's ἐπ-
    expect(mapped('V e)foreu/w  aor ind pass 2nd pl⇥homeric ionic⇥unaugmented⇥aor_pass,euw', 'ἐπορεύθητε')).toBe('unmapped');
    // a verb whose stem is the form's own is still the imperative
    expect(mapped('V poreu/w  aor ind pass 2nd pl⇥homeric ionic⇥unaugmented⇥aor_pass,euw', 'πορεύθητε')).toEqual([nfc('πορεύομαι/V-APM-2P'), nfc('πορεύομαι/V-AOM-2P')]);
    expect(mapped('V a(gni/zw  aor ind pass 2nd pl⇥homeric ionic⇥unaugmented⇥aor_pass,izw', 'ἁγνίσθητε')).toEqual([nfc('ἁγνίζω/V-APM-2P')]);
  });

  // mw-u2w5klk.477: Morpheus's own lexicon names these lemmas wrongly (the real cruncher, `bin/cruncher -S`, on e)pe/sxon, e)pe/xei, e)pisxw/n and katalelimme/noi:
  // `V e)pw/xato  aor ind act 3rd pl` is ἐπέχω's aorist, a form where its lemma should be, and `P kata/-li/ptomai  perf part mp` is καταλείπω's perfect passive under a verb that is none)
  it('a lemma Morpheus names wrongly is the dictionary lemma (ἐπώχατο is ἐπέχω, κατά-λίπτομαι is καταλείπω)', () => {
    const mapped = (segment: string, form: string) => mapAnalysis(parseAnalysis(segment.replaceAll('⇥', '\t'))!, form)?.map((m) => `${m.lemma}/${m.code}`) ?? 'unmapped';
    expect(mapped('V e)pw/xato  aor ind act 3rd pl⇥⇥⇥aor2', 'ἐπέσχον')).toEqual([nfc('ἐπέχω/V-2AAI-3P')]);
    expect(mapped('V e)pw/xato  pres ind act 3rd sg⇥⇥⇥w_stem,reg_conj', 'ἐπέχει')).toEqual([nfc('ἐπέχω/V-PAI-3S')]);
    expect(mapped('P e)pw/xato  aor part act masc nom sg⇥⇥⇥aor2', 'ἐπισχών')).toEqual([nfc('ἐπέχω/V-2AAP-NSM')]);
    // a perfect middle or passive of a verb that is no deponent is TAGNT's P or M, not the N of a lemma in -μαι
    expect(mapped('P kata/-li/ptomai  perf part mp masc nom/voc pl⇥⇥redupl⇥perfp_p,ptw', 'καταλελιμμένοι')).toEqual([
      nfc('καταλείπω/V-RPP-NPM'),
      nfc('καταλείπω/V-RPP-VPM'),
      nfc('καταλείπω/V-RMP-NPM'),
      nfc('καταλείπω/V-RMP-VPM'),
    ]);
    // the compounds of the same verb, and the form's own prefix where Morpheus gave only κατά
    expect(mapped('P kata/-li/ptomai  perf part mp masc nom/voc pl⇥⇥redupl⇥perfp_p,ptw', 'ἐγκαταλελιμμένοι')[0]).toBe(nfc('ἐγκαταλείπω/V-RPP-NPM'));
    expect(mapped('P u(po/-li/ptomai  perf part mp masc nom/voc pl⇥⇥redupl⇥perfp_p,ptw', 'ὑπολελιμμένοι')[0]).toBe(nfc('ὑπολείπω/V-RPP-NPM'));
    expect(mapped('P e)k-li/ptomai  perf part mp masc nom sg⇥⇥redupl⇥perfp_p,ptw', 'ἐκλελιμμένος')[0]).toBe(nfc('ἐκλείπω/V-RPP-NSM'));
    // a lemma Morpheus names rightly, and a compound it writes with a hyphen that has no better name, stay as they are
    expect(mapped('V e)ni_/sxu_san,e)n-i)sxu/w  aor ind act 3rd pl⇥⇥⇥aor1,reg_conj', 'ἐνίσχυσαν')).toEqual([nfc('ἐν-ἰσχύω/V-AAI-3P')]);
    expect(mapped('V e)pixe/w  imperf ind act 3rd sg⇥attic epic⇥contr⇥evw_pr,ev_stem', 'ἐπέχει')).toEqual([nfc('ἐπιχέω/V-IAI-3S')]);
  });

  // mw-u2w5klk.494 (a fold of .374 and .483): the lemmas below are Morpheus's own, from the real cruncher (`bin/cruncher -S` on a)postai/h, a)nista=|, kateli/phsan, e)ceraunh/sei and a)peppoih/sw),
  // and each is repaired in MORPHEUS_LEMMAS, one MAPPING_VERSION for all
  describe('Morpheus names a verb by a later principal part, a made-up verb or a hyphenated compound TBESG has none of (MORPHEUS_LEMMAS)', () => {
    const mapped = (segment: string, form: string) => mapAnalysis(parseAnalysis(segment.replaceAll('⇥', '\t'))!, form)?.map((m) => `${m.lemma}/${m.code}`).sort() ?? 'unmapped';

    it('a later principal part: ἀποσταίη is ἀφίστημι (Morpheus lists it under ἀφεστήξω, Job 31:22)', () => {
      expect(mapped('V a)festh/cw  aor opt act 3rd sg⇥⇥⇥ami_aor', 'ἀποσταίη')).toEqual([nfc('ἀφίστημι/V-2AAO-3S')]);
      expect(mapped('P a)festh/cw  perf part act masc acc sg⇥⇥redupl⇥perfa_k', 'ἀφεστηκότα')[0]).toBe(nfc('ἀφίστημι/V-RAP-ASM'));
    });

    it('a made-up verb is the dictionary verb: κατά-λιπάω is καταλείπω, ἀνά-ἱστάω is ἀνίστημι, ἐκ-ἐραυνάω is ἐξερευνάω', () => {
      expect(mapped('V kata/-lipa/w  aor ind act 3rd pl⇥attic ionic⇥⇥aor1,aw_denom', 'κατελίπησαν')).toEqual([nfc('καταλείπω/V-AAI-3P')]);
      expect(mapped('V a)na/-i(sta/w  pres subj act 3rd sg⇥⇥comp_only contr⇥aw_pr,a_stem', 'ἀνιστᾷ')).toEqual([nfc('ἀνίστημι/V-PAI-3S'), nfc('ἀνίστημι/V-PAS-3S')]);
      expect(mapped('V e)k-e)rauna/w  fut ind act 3rd sg⇥attic ionic⇥⇥reg_fut,aw_denom', 'ἐξεραυνήσει')).toEqual([nfc('ἐξερευνάω/V-FAI-3S')]);
    });

    it('a verb that is none, under a form it does not belong to, is no reading at all (ἐπί-οἰάω for ἀπεποιήσω)', () => {
      expect(mapped('V e)pi/-oi)a/w  aor subj act 1st sg⇥⇥⇥aor1,aw_denom', 'ἀπεποιήσω')).toBe('unmapped');
    });

    it('ἐπαραρίσκω, a verb that is none of the Septuagint\'s, is no reading of ἐπάρθητε beside ἐπαίρω (its first two letters match the form\'s, so the guard alone keeps it; mw-u2w5klk.517)', () => {
      expect(mapped('V e)parari/skw  aor ind pass 2nd pl⇥homeric ionic⇥unaugmented⇥aor_pass', 'ἐπάρθητε')).toBe('unmapped');
      expect(mapped('V e)parari/skw  aor part pass masc nom sg⇥⇥⇥aor_pass', 'ἐπαρθείς')).toBe('unmapped');
      expect(mapped('V e)pai/rw  aor ind pass 2nd pl⇥homeric ionic⇥unaugmented⇥aor_pass', 'ἐπάρθητε')).toEqual([nfc('ἐπαίρω/V-APM-2P')]);
    });

    it('κριθάω, "to be barley-fed", is no reading of κρίθητε beside κρίνω (no Septuagint form wants it; mw-u2w5klk.541)', () => {
      expect(mapped('V kriqa/w  pres ind act 2nd pl⇥⇥⇥aw_pr', 'κρίθητε')).toBe('unmapped');
      expect(mapped('V kriqa/w  pres imptv act 2nd pl⇥⇥⇥aw_pr', 'κρίθητε')).toBe('unmapped');
      expect(mapped('V kri/nw  aor ind pass 2nd pl⇥homeric ionic⇥unaugmented⇥aor_pass', 'κρίθητε')).toEqual([nfc('κρίνω/V-APM-2P')]);
    });

    it('a name Morpheus lists as a plural (-pl) is the name: Ἀστάρτη, not Ἀστάρτη-πλ', () => {
      expect(mapped('N *)asta/rth-pl  fem dat pl⇥⇥⇥h_hs', 'Ἀστάρταις')).toEqual([nfc('Ἀστάρτη/N-DPF')]);
    });

    it('a noun Morpheus lists by its plural is the singular: μυξωτήρ, not μυξωτῆρες (Zec.4:12#21 μυξωτήρων, mw-u2w5klk.901)', () => {
      expect(mapped('N mucwth=res  masc gen pl⇥⇥⇥hr_hros', 'μυξωτήρων')).toEqual([nfc('μυξωτήρ/N-GPM')]);
      // a cache made before the repair still holds the plural as the lemma: reading it gives the singular
      const cache = parseCache(['form\tanalyses', `${nfc('μυξωτήρων')}\t${nfc('μυξωτῆρες')}/N-GPM`].join('\n') + '\n');
      expect(cache.get(nfc('μυξωτήρων'))?.analyses).toEqual([{ lemma: nfc('μυξωτήρ'), code: 'N-GPM' }]);
    });

    it('a hyphenated compound TBESG has when joined stays as Morpheus prints it', () => {
      expect(mapped('V e)n-i)sxu/w  aor ind act 3rd pl⇥⇥⇥aor1,reg_conj', 'ἐνίσχυσαν')).toEqual([nfc('ἐν-ἰσχύω/V-AAI-3P')]);
    });

    it('the table names no wrong lemma twice over: no repair is itself repaired, none leaves a hyphen a verb of its own could drop, and no choices row names a lemma it repairs', () => {
      for (const [wrong, right] of MORPHEUS_LEMMAS) {
        expect(MORPHEUS_LEMMAS.has(right), `${wrong} -> ${right} is repaired again`).toBe(false);
        expect(right === wrong, `${wrong} is its own repair`).toBe(false);
      }
      const named: string[] = [];
      for (const dir of ['data/lxx/choices', 'data/lxx/recheck']) {
        for (const file of readdirSync(dir).filter((f) => f.endsWith('.tsv'))) {
          for (const line of readFileSync(join(dir, file), 'utf8').split('\n')) {
            const lemma = line.split('\t')[2]?.normalize('NFC');
            if (lemma && MORPHEUS_LEMMAS.has(lemma)) named.push(`${dir}/${file}: ${line.split('\t')[0]} ${lemma}`);
          }
        }
      }
      expect(named, 'a choices row that names the lemma Morpheus got wrong would be refused once the cache is rebuilt: write the repair').toEqual([]);
    });
  });

  it('verb, infinitive: no person or number', () => {
    expect(codes('V teleuta/w  pres inf act⇥attic⇥contr⇥aw_pr,aw_denom')).toEqual(['τελευτάω/V-PAN']);
    expect(codes('V e)ktre/fw  aor inf mid⇥⇥⇥w_stem,aor1')).toEqual(['ἐκτρέφω/V-AMN']);
  });

  it('participle: voice, then gender, case and number', () => {
    expect(codes('P za/w  pres part act fem gen pl⇥⇥contr⇥aw_pr')).toEqual(['ζάω/V-PAP-GPF']);
    expect(codes('P lu/w  aor part pass neut nom/voc/acc pl⇥⇥⇥aor_pass')).toEqual(['λύω/V-APP-NPN', 'λύω/V-APP-VPN', 'λύω/V-APP-APN']);
  });

  it('noun: N, then case, number and gender; a list of genders or cases is one code each', () => {
    expect(codes('N makro/ths  fem acc sg⇥⇥⇥hs_htos')).toEqual(['μακρότης/N-ASF']);
    expect(codes('N *da_rei_/ou,*darei=os  masc gen sg⇥⇥⇥os_ou')).toEqual(['Δαρεῖος/N-GSM']);
    expect(codes('N do/ru  neut dat sg⇥⇥indeclform⇥irreg_decl3')).toEqual(['δόρυ/N-DSN']);
    expect(codes('N ku/wn  masc/fem gen pl⇥⇥indeclform⇥irreg_decl3')).toEqual(['κύων/N-GPM', 'κύων/N-GPF']);
    expect(codes('N pa=s  masc acc sg⇥⇥indeclform⇥irreg_adj3')).toEqual(['πᾶς/A-ASM']);
    expect(codes('N *)iwa/ ⇥⇥indeclform⇥exclam')).toBe('unmapped');
    expect(codes('N lo/gos  masc nom/voc sg⇥⇥⇥os_ou')).toEqual(['λόγος/N-NSM', 'λόγος/N-VSM']);
    expect(codes('N dw=ron  neut nom/voc/acc pl⇥⇥⇥os_ou')).toEqual(['δῶρον/N-NPN', 'δῶρον/N-VPN', 'δῶρον/N-APN']);
  });

  it('adjective: A, by an adjective’s ending table', () => {
    expect(codes('N a)mfo/teros  masc/neut gen sg⇥⇥⇥os_h_on')).toEqual(['ἀμφότερος/A-GSM', 'ἀμφότερος/A-GSN']);
    expect(codes('N a)lhqh/s  fem acc sg⇥⇥⇥hs_es')).toEqual(['ἀληθής/A-ASF']);
  });

  it('indeclinable words: a conjunction, a particle, an adverb, a preposition, from the class after indeclform', () => {
    expect(codes('N kai/,kai/ ⇥⇥indeclform⇥conj')).toEqual(['καί/CONJ']);
    expect(codes('N me/n,me/n ⇥⇥indeclform⇥particle')).toEqual(['μέν/PRT', 'μέν/CONJ']);
    expect(codes('N tw/,tw=| ⇥⇥indeclform⇥adverb')).toEqual(['τῷ/ADV']);
    expect(codes('N e)n ⇥⇥indeclform⇥prep')).toEqual(['ἐν/PREP']);
    expect(codes('N du/o ⇥⇥indeclform⇥numeral')).toBe('unmapped');
  });

  it('the article: T, by case, number and gender', () => {
    expect(codes('N o(  masc/neut gen sg⇥⇥indeclform⇥article')).toEqual(['ὁ/T-GSM', 'ὁ/T-GSN']);
  });

  it('leaves unmapped what TAGNT has no code for or the mapping cannot tell: the dual, a comparative, a dialect without Attic, an unaugmented form, a pronoun, a pluperfect', () => {
    expect(codes('N a)mfo/teros  masc/neut nom/voc/acc dual⇥⇥⇥os_h_on')).toBe('unmapped');
    expect(codes('N ne/os  masc nom comp sg⇥⇥⇥os_h_on')).toBe('unmapped');
    expect(codes('N a)mfo/teros  masc/neut gen sg⇥doric aeolic⇥⇥os_h_on')).toBe('unmapped');
    expect(codes('V teleuta/w  imperf ind act 3rd pl⇥epic doric aeolic⇥unaugmented⇥ath_primary,aw_denom')).toBe('unmapped');
    expect(codes('V bio/w  imperf ind mp 2nd sg⇥attic epic doric⇥contr unaugmented⇥w_stem')).toBe('unmapped');
    expect(codes('N au)to/s  fem nom pl⇥⇥indeclform⇥demonstr')).toBe('unmapped');
    expect(codes('V lu/w  plup ind act 3rd sg⇥attic epic⇥contr⇥perf_act,reg_conj')).toBe('unmapped');
    expect(codes('V lu/w  pres ind act 3rd dual⇥⇥⇥w_stem')).toBe('unmapped');
    expect(codes('E *ku=ros,Cyrus  masc nom sg⇥⇥⇥os_ou')).toBe('unmapped');
  });

  it('voice: mp is told by the lemma: a deponent’s present is N, its aorist and future D and O; any other verb’s mp is P or M (TAGNT’s E is not offered)', () => {
    expect(codes('V korei=tai,kore/w  pres ind mp 3rd sg⇥attic epic⇥contr⇥ew_pr,ew_denom')).toEqual(['κορέω/V-PPI-3S', 'κορέω/V-PMI-3S']);
    expect(codes('V a)fhge/omai  pres ind mp 3rd sg⇥attic epic doric aeolic⇥contr⇥ew_pr,ew_denom')).toEqual(['ἀφηγέομαι/V-PNI-3S']);
    expect(codes('V e)piske/ptomai  aor ind mp 3rd pl⇥⇥⇥aor2_pass,ptw')).toEqual(['ἐπισκέπτομαι/V-2ADI-3P', 'ἐπισκέπτομαι/V-2AOI-3P']);
    expect(codes('V de/omai  fut ind mp 2nd sg⇥⇥⇥reg_fut,ew_denom')).toEqual(['δέομαι/V-FDI-2S', 'δέομαι/V-FOI-2S']);
    expect(voicesOf('mid', 'A', 'βούλομαι')).toEqual(['M', 'D']);
    expect(voicesOf('mid', 'A', 'λύω')).toEqual(['M']);
    expect(voicesOf('pass', 'P', 'λύω')).toEqual(['P']);
    expect(voicesOf('pass', 'P', 'λέγομαι')).toEqual(['P']);
    expect(voicesOf('act', 'P', 'λύω')).toEqual(['A']);
  });

  it('a pronoun declined as an adjective (αὐτός, art_adj) is not a candidate: TAGNT writes it P, so an A would be false', () => {
    expect(codes('N au)to/s  fem nom/voc pl⇥⇥⇥art_adj')).toBe('unmapped');
    expect(codes('N h(/mos  masc/neut gen pl⇥⇥⇥os_h_on')).toBe('unmapped');
    expect(unmappedWhy(parseAnalysis('N au)to/s  fem nom/voc pl\t\t\tart_adj')!)).toBe('a pronoun');
    expect(codes('N a)/llos  masc nom sg⇥⇥⇥os_h_on')).toEqual(['ἄλλος/A-NSM']);
  });

  it('a noun’s nu_movable and a_priv flags change nothing and map; a superlative’s irreg_superl does not', () => {
    expect(codes('N pri/wn1  masc dat pl⇥⇥nu_movable⇥wn_onos')).toEqual(['πρίων/N-DPM']);
    expect(codes('N a)/nombros  masc/fem acc sg⇥⇥a_priv⇥os_on')).toEqual(['ἄνομβρος/A-ASM', 'ἄνομβρος/A-ASF']);
    expect(codes('N kalo/s  fem gen pl⇥⇥irreg_superl⇥os_h_on')).toBe('unmapped');
    expect(codes('N migh/s  masc/fem/neut dat pl⇥attic epic⇥contr nu_movable poetic⇥hs_es')).toEqual(['μιγής/A-DPM', 'μιγής/A-DPF', 'μιγής/A-DPN']);
    expect(codes('N *)oni/as  masc acc sg⇥⇥poetic⇥hs_ou')).toEqual(['Ὀνίας/N-ASM']);
  });

  it('a contracted adjective in -εος (χρυσοῦς, ἀργυροῦς) is an adjective by its table eos_eh_eon, not a noun (mw-u2w5klk.712)', () => {
    expect(codes('N xru/seos  masc nom/voc pl⇥attic⇥contr⇥eos_eh_eon')).toEqual(['χρύσεος/A-NPM', 'χρύσεος/A-VPM']);
    expect(codes('N a)rgu/reos  masc/neut dat pl⇥attic⇥contr⇥eos_eh_eon')).toEqual(['ἀργύρεος/A-DPM', 'ἀργύρεος/A-DPN']);
    // the noun table of the same ending shape stays a noun's
    expect(codes('N ka/neon  neut nom/voc/acc pl⇥⇥contr⇥eos_eou')).toEqual(['κάνεον/N-NPN', 'κάνεον/N-VPN', 'κάνεον/N-APN']);
  });

  it('a verbal adjective (verb_adj1, verb_adj2: -τός, -τέος) and a u-stem adjective (us_u) are adjectives by their tables, not nouns (mw-u2w5klk.721)', () => {
    expect(codes('N dokimasto/s  masc nom sg⇥⇥⇥verb_adj1')).toEqual(['δοκιμαστός/A-NSM']);
    expect(codes('N dokimasto/s  fem gen pl⇥⇥⇥verb_adj1')).toEqual(['δοκιμαστός/A-GPF']);
    expect(codes('N lhkto/s  neut acc sg⇥⇥⇥verb_adj2')).toEqual(['ληκτός/A-ASN']);
    expect(codes('N polu/s  masc nom sg⇥⇥⇥us_u')).toEqual(['πολύς/A-NSM']);
    // us_uos holds mostly nouns (ἔγχελυς, πάχυς: 145 noun stems to 14 adjective), so it stays a noun's table
    expect(codes('N e)/gxelus  fem nom sg⇥⇥⇥us_uos')).toEqual(['ἔγχελυς/N-NSF']);
  });

  it('says why a reading is left out, in the words the coverage count groups them by', () => {
    const why = (segment: string): string | undefined => unmappedWhy(parseAnalysis(segment.replaceAll('⇥', '\t'))!);
    expect(why('V lu/w  futperf ind mp 3rd sg⇥⇥⇥perfp_vow')).toBe('future perfect');
    expect(why('V lu/w  perf ind act 3rd sg⇥⇥⇥perf_act')).toBeUndefined();
    expect(why('V e)pakou/w  plup ind act 3rd pl⇥attic epic doric aeolic⇥attic_redupl⇥perf_act')).toBe('pluperfect');
    expect(why('N da/ra  fem nom/voc/acc dual⇥⇥⇥a_hs')).toBe('the dual');
    expect(why('N du/o ⇥⇥indeclform⇥numeral')).toBe('a numeral');
    expect(why('V kate/dw  pres imperat act 2nd sg⇥epic⇥⇥w_stem')).toBe('a dialect without Attic');
    expect(why('V qale/w  imperf ind act 2nd sg⇥epic ionic⇥unaugmented⇥ew_pr,ew_denom')).toBe('a dialect without Attic');
    expect(why('V bio/w  imperf ind mp 2nd sg⇥attic epic doric⇥contr unaugmented⇥w_stem')).toBe('an unaugmented form');
    expect(why('V e)/xw  aor imperat act 2nd sg⇥⇥⇥')).toBe('an aorist whose table does not say first or second');
    expect(why('N ne/os  masc nom comp sg⇥⇥⇥os_h_on')).toBe('a comparative or superlative');
    expect(why('N megalopreph/s  adverbial⇥attic epic doric⇥contr⇥hs_es')).toBe('an adverb made from an adjective');
    expect(why('N lo/gos  masc nom sg⇥⇥⇥os_ou')).toBeUndefined();
  });

  it('a form: its mapped readings once each in a fixed order, and how many it could not map', () => {
    const entry = parseCruncher('x\n<NL>N lo/gos  masc nom sg\t\t\tos_ou</NL><NL>N lo/gos  masc nom sg\t\t\tos_ou</NL><NL>N lo/gos  masc nom sg\tdoric\t\tos_ou</NL><NL>E lo/gos,word  masc nom sg\t\t\tos_ou</NL>\n')[0];
    expect(formOf(entry)).toEqual({ analyses: [{ lemma: 'λόγος', code: 'N-NSM' }], unmapped: 1 });
  });

  it('the cache is a two-column file: the form, then lemma/code readings joined by | and one "unmapped" for each reading left out; it reads back as it was written', () => {
    const cache = new Map([
      [nfc('ἐξέθρεψεν'), { analyses: [{ lemma: nfc('ἐκτρέφω'), code: 'V-AAI-3S' }], unmapped: 0 }],
      [nfc('καταδιώξεται'), { analyses: [{ lemma: nfc('καταδιώκω'), code: 'V-FMI-3S' }], unmapped: 1 }],
      [nfc('ζωσῶν'), { analyses: [], unmapped: 0 }],
    ]);
    const text = cacheText(cache);
    expect(text.split('\n')[0]).toBe('form\tanalyses');
    expect(text.split('\n')[1]).toBe(`# mapping ${MAPPING_VERSION}`);
    expect(text).toContain('καταδιώξεται\tκαταδιώκω/V-FMI-3S | unmapped\n');
    expect(text.endsWith('\n')).toBe(true);
    expect(parseCache(text)).toEqual(cache);
    expect(cacheText(parseCache(text))).toBe(text);
  });
});

describe('derive.ts with the cache of the sample file (the seven forms with no candidate)', () => {
  const forms = (result: BookResult): string[] => result.pending.filter((w) => w.candidates.length === 0).map((w) => keyOf(result.words.find((x) => x.ref === w.ref)!.form));

  it('has no candidate for the seven forms without Morpheus (the guard for the rest)', async () => {
    const gen = await runDerive(['--book', 'gen'], { input: GEN_1, outDir: tmp() });
    const psa = await runDerive(['--book', 'psa'], { input: PSA_22, outDir: tmp() });
    expect([...forms(gen), ...forms(psa)].map(nfc).sort()).toEqual(SEVEN.map((f) => keyOf(f)).map(nfc).sort());
  });

  async function withMorpheus(book: 'gen' | 'psa'): Promise<{ result: BookResult; outDir: string; log: string[] }> {
    const outDir = tmp();
    const log: string[] = [];
    const result = await runDerive(['--book', book], { input: book === 'gen' ? GEN_1 : PSA_22, outDir, log: (l) => log.push(l), morpheus: fakeEngine() });
    return { result, outDir, log };
  }
  const wordOf = (result: BookResult, form: string) => {
    const word = result.words.find((w) => nfc(keyOf(w.form)) === nfc(keyOf(form)))!;
    return [...result.derived, ...result.pending].find((w) => w.ref === word.ref)!;
  };
  const pairs = (w: { candidates: readonly { lemma: string; morph: string }[] }): string[] => w.candidates.map((c) => `${c.lemma}/${c.morph}`);

  it('gives a word candidates where the sample gives analyses mapped to TAGNT codes, support “morpheus”', async () => {
    const { result: psa, outDir } = await withMorpheus('psa');
    expect(pairs(wordOf(psa, 'ἐξέθρεψεν'))).toEqual([nfc('ἐκτρέφω/V-AAI-3S')]);
    expect(pairs(wordOf(psa, 'καταδιώξεται'))).toEqual([nfc('καταδιώκω/V-FMI-3S')]);
    expect(pairs(wordOf(psa, 'μακρότητα'))).toEqual([nfc('μακρότης/N-ASF')]);
    const { result: gen } = await withMorpheus('gen');
    expect(pairs(wordOf(gen, 'Γενηθήτωσαν'))).toEqual([nfc('γίγνομαι/V-AOM-3P'), nfc('γίγνομαι/V-APM-3P')]);
    const pending = readFileSync(join(outDir, 'pending', 'psa.tsv'), 'utf8');
    expect(pending).toMatch(/ἐκτρέφω\/V-AAI-3S\/morpheus\t/);
    expect(wordOf(psa, 'ἐξέθρεψεν').notes).toContain('morpheus: candidates from the second method, for the model');
  });

  it('leaves “no candidate” where the image does not know the form (ἐλίπανας) or gives only a reading the mapping leaves out (αὐταί, a pronoun)', async () => {
    const { result: gen } = await withMorpheus('gen');
    const { result: psa } = await withMorpheus('psa');
    expect(wordOf(psa, 'ἐλίπανας').candidates).toEqual([]);
    expect(wordOf(psa, 'αὐταί').candidates).toEqual([]);
    expect(pairs(wordOf(gen, 'ζωσῶν'))).toEqual([nfc('ζάω/V-PAP-GPF')]);
    expect([...forms(gen), ...forms(psa)].map(nfc).sort()).toEqual([nfc('ἐλίπανας'), nfc('αὐταί')].sort());
  });

  it('settles nothing by itself: a word given candidates is still waiting for a choice', async () => {
    const { result: psa } = await withMorpheus('psa');
    expect(psa.pending.map((w) => w.ref)).toContain(psa.words.find((w) => nfc(keyOf(w.form)) === nfc('ἐξέθρεψεν'))!.ref);
  });

  it('writes data/lxx/morpheus/m<N>/<book>.tsv, asks Morpheus for the forms with no candidate and the pending words the New Testament does not show (mw-u2w5klk.287), and asks again for none once they are cached', async () => {
    const calls: string[][] = [];
    const outDir = tmp();
    await runDerive(['--book', 'psa'], { input: PSA_22, outDir, morpheus: fakeEngine(calls) });
    expect(calls).toHaveLength(1);
    const asked = calls[0].map(fromBeta).map(nfc);
    for (const form of ['αὐταί', 'ἐλίπανας', 'ἐξέθρεψεν', 'καταδιώξεται', 'μακρότητα']) expect(asked).toContain(nfc(form));
    // and the others it is asked are pending words the New Testament does not show (names, and words the rules read by a stem); a word layer 1 or 2 settled is not asked
    expect(asked).not.toContain(nfc('κύριος'));
    const file = morpheusCacheFile(join(outDir, 'morpheus'), 'psa');
    expect(readFileSync(file, 'utf8')).toContain('ἐξέθρεψεν\tἐκτρέφω/V-AAI-3S\n');
    expect(readFileSync(file, 'utf8')).toContain('αὐταί\tunmapped\n');
    expect(readFileSync(file, 'utf8')).toContain('ἐλίπανας\t\n');
    await runDerive(['--book', 'psa'], { input: PSA_22, outDir, morpheus: fakeEngine(calls) });
    expect(calls).toHaveLength(1);
  });

  it('also asks about the guesses in the choices files, and --no-morpheus leaves the step off', async () => {
    const calls: string[][] = [];
    const outDir = tmp();
    const base = await runDerive(['--book', 'gen'], { input: GEN_1, outDir: tmp() });
    const ref = base.pending.find((w) => w.candidates.length > 0)!.ref;
    mkdirSync(join(outDir, 'choices'), { recursive: true });
    const guessed = base.words.find((w) => w.ref === ref)!.form;
    writeFileSync(join(outDir, 'choices', 'gen-01.tsv'), `ref\tparsing\tlemma\tmark\n${ref}\tN-NSM\tx\tguess\n`);
    await runDerive(['--book', 'gen'], { input: GEN_1, outDir, morpheus: fakeEngine(calls) });
    expect(calls[0].map(fromBeta).map(nfc)).toContain(nfc(morpheusKey(guessed)));
    const off = tmp();
    await runDerive(['--book', 'gen', '--no-morpheus'], { input: GEN_1, outDir: off, morpheus: fakeEngine(calls) });
    expect(calls).toHaveLength(1);
    expect(existsSync(join(off, 'morpheus'))).toBe(false);
  });
});

describe('derive.ts with no Docker', () => {
  const files = (dir: string): Record<string, string> =>
    Object.fromEntries(['derived', 'pending'].flatMap((d) => readdirSync(join(dir, d)).map((f) => [`${d}/${f}`, readFileSync(join(dir, d, f), 'utf8')] as const)));

  it('prints one “Morpheus skipped:” line and writes the same bytes as a run with the step off', async () => {
    const empty = tmp();
    const was = process.env.PATH;
    process.env.PATH = empty;
    try {
      expect(dockerEngine().unavailable()).toMatch(/docker/i);
      const offDir = tmp();
      const offLog: string[] = [];
      await runDerive(['--book', 'psa'], { input: PSA_22, outDir: offDir, log: (l) => offLog.push(l) });
      const onDir = tmp();
      const onLog: string[] = [];
      await runDerive(['--book', 'psa'], { input: PSA_22, outDir: onDir, log: (l) => onLog.push(l), morpheus: dockerEngine() });
      const skipped = onLog.filter((l) => l.startsWith('Morpheus skipped: '));
      expect(skipped).toHaveLength(1);
      expect(onLog.filter((l) => !l.startsWith('Morpheus skipped: ')).map((l) => l.replaceAll(onDir, 'OUT'))).toEqual(offLog.map((l) => l.replaceAll(offDir, 'OUT')));
      expect(files(onDir)).toEqual(files(offDir));
      expect(existsSync(join(onDir, 'morpheus'))).toBe(false);
    } finally {
      process.env.PATH = was;
    }
  });

  it('says it once for a whole run of books, and names how to get the image', () => {
    const log: string[] = [];
    const engine: MorpheusEngine = { unavailable: () => 'the image lampas-morpheus is not here', crunch: () => '' };
    const state = { said: false };
    const dir = tmp();
    for (const book of ['a', 'b']) ensureCache(engine, dir, book, ['λόγος'], (l) => log.push(l), state);
    expect(log).toEqual(['Morpheus skipped: the image lampas-morpheus is not here']);
    expect(MORPHEUS.build).toContain(MORPHEUS.commit);
  });
});

describe('the guesses against Morpheus: agreed, disagreed, unknown', () => {
  /** The Ps 22 fixture's five words with no candidate, each guessed: two the sample agrees with, one it does not (καταδιώξεται, guessed as a passive), two it cannot say (ἐλίπανας, which Morpheus does not know, and αὐταί, a pronoun it does not map). */
  const GUESSES = [
    ['ἐξέθρεψεν', 'V-AAI-3S', 'ἐκτρέφω'],
    ['ἐλίπανας', 'V-AAI-3S', 'λιπαίνω'],
    ['αὐταί', 'P-NPF', 'αὐτός'],
    ['καταδιώξεται', 'V-FPI-3S', 'καταδιώκω'],
    ['μακρότητα', 'N-ASF', 'μακρότης'],
  ] as const;

  async function setup(): Promise<{ outDir: string; choicesDir: string; input: DeriveInput }> {
    const outDir = tmp();
    const choicesDir = tmp();
    const base = await runDerive(['--book', 'psa'], { input: PSA_22, outDir: tmp() });
    const refOf = (form: string): string => base.words.find((w) => nfc(keyOf(w.form)) === nfc(form))!.ref;
    writeFileSync(join(choicesDir, 'psa-01.tsv'), ['ref\tparsing\tlemma\tmark', ...GUESSES.map(([f, p, l]) => `${refOf(f)}\t${p}\t${nfc(l)}\tguess`)].join('\n') + '\n');
    await runDerive(['--book', 'psa'], { input: PSA_22, outDir, morpheus: fakeEngine(), choicesDir });
    return { outDir, choicesDir, input: PSA_22 };
  }

  it('counts agreed, disagreed and unknown over the guesses of a choices file (release.ts)', async () => {
    const { outDir, choicesDir, input } = await setup();
    const log: string[] = [];
    const error = await runRelease(['--book', 'psa'], { input, outDir, choicesDir, log: (l) => log.push(l), known: () => [] }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect(log.some((l) => l.includes('Morpheus: 2 agreed, 1 disagreed, 2 unknown'))).toBe(true);
  });

  it('counts a guess Morpheus agreed with by lemma and parsing, a mapped reading none of which fits as disagreed, and no mapped reading as unknown', () => {
    const cache = parseCache(
      ['form\tanalyses', `${nfc('ἔθηκεν')}\t${nfc('τίθημι')}/V-AAI-3S | ${nfc('τίθημι')}/V-2AAI-3S`, `${nfc('ἔστη')}\t${nfc('ἵστημι')}/V-2AAI-3S`, `${nfc('ζωσῶν')}\tunmapped`].join('\n') + '\n',
    );
    const row = (form: string, lemma: string, morph: string) => ({ form, lemma: nfc(lemma), morph });
    const counts = morpheusCounts(
      [row('ἔθηκεν', 'τίθημι', 'V-2AAI-3S'), row('ἔστη', 'ἵστημι', 'V-AAI-3S'), row('ἔστη', 'ἵστημι', 'V-2AAI-3S'), row('ζωσῶν', 'ζάω', 'V-PAP-GPF'), row('ἄλλο', 'ἄλλος', 'A-NSN')],
      cache,
    );
    expect(counts).toEqual({ agreed: 2, disagreed: 1, unknown: 2 });
    const lemmaOnly = morpheusCounts([row('ἔθηκεν', 'ἄλλο', 'V-AAI-3S')], cache);
    expect(lemmaOnly).toEqual({ agreed: 0, disagreed: 1, unknown: 0 });
  });

  it('lxx:report prints the three numbers for the book, and a dash for a book with no cache', async () => {
    const { outDir, choicesDir, input } = await setup();
    const doc = join(tmp(), 'lxx-report.md');
    const out = await runReport(['--build', '55'], { input, doc, choicesDir, recheckDir: tmp(), morpheusDir: join(outDir, 'morpheus'), known: () => [], books: [['Psa', 'Psalms']] });
    expect(out.rows[0].morpheus).toEqual({ agreed: 2, disagreed: 1, unknown: 2 });
    expect(readFileSync(doc, 'utf8')).toContain('Morpheus agreed / differed / unknown');
    expect(readFileSync(doc, 'utf8')).toMatch(/\| Psalms \(Psa\) \|.*\| 2 \/ 1 \/ 2 \|/);
    const none = await runReport(['--build', '55'], { input, doc: join(tmp(), 'r.md'), choicesDir, recheckDir: tmp(), morpheusDir: tmp(), known: () => [], books: [['Psa', 'Psalms']] });
    expect(none.rows[0].morpheus).toBeUndefined();
    expect(none.text).toMatch(/\| Psalms \(Psa\) \|.*\| — \| /);
    expect(readChoices(readFileSync(join(choicesDir, 'psa-01.tsv'), 'utf8')).size).toBe(5);
  });
});

describe('the known-answer check and the coverage count (morpheus-check.ts) on the sample file', () => {
  const entries = crunchForms(fakeEngine(), SEVEN.map((f) => morpheusKey(f)));
  const row = (form: string, lemma: string, morph: string): TagntRow => ({ book: 'Psa', chapter: 22, verse: 1, word: 1, editions: 'NKO', form, lemma: nfc(lemma), morph, name: false });
  const entryOf = (form: string) => entries.get(nfc(morpheusKey(form)));

  it('asks each form once and answers an unknown form with an entry with no readings', () => {
    expect([...entries.keys()].sort()).toEqual(SEVEN.map((f) => nfc(morpheusKey(f))).sort());
    expect(entryOf('ἐλίπανας')!.raws).toEqual([]);
    expect(entryOf('ἐξέθρεψεν')!.raws).toHaveLength(1);
  });

  it('puts a word against its entry: a hit (lemma by its letters, and the parsing), a lemma with another parsing, another lemma, nothing mapped, nothing known', () => {
    expect(verdictOf(row('ἐξέθρεψεν', 'ἐκτρέφω', 'V-AAI-3S'), entryOf('ἐξέθρεψεν')).outcome).toBe('hit');
    expect(verdictOf(row('ἐξέθρεψεν', 'ἐκτρεφω', 'V-AAI-3S'), entryOf('ἐξέθρεψεν')).outcome).toBe('hit');
    expect(verdictOf(row('ἐξέθρεψεν', 'ἐκτρέφω', 'V-AAI-3P'), entryOf('ἐξέθρεψεν')).outcome).toBe('wrong parsing');
    expect(verdictOf(row('ἐξέθρεψεν', 'τρέφω', 'V-AAI-3S'), entryOf('ἐξέθρεψεν')).outcome).toBe('wrong lemma');
    expect(verdictOf(row('αὐταί', 'αὐτός', 'P-NPF'), entryOf('αὐταί')).outcome).toBe('not mapped');
    expect(verdictOf(row('ἐλίπανας', 'λιπαίνω', 'V-AAI-2S'), entryOf('ἐλίπανας')).outcome).toBe('unknown');
    expect(verdictOf(row('x', 'x', 'N-NSM'), undefined).outcome).toBe('unknown');
  });

  it('counts a chapter: outcomes, what was offered and right by TAGNT’s kind of word, and the misses with their readings', () => {
    const rows = [row('ἐξέθρεψεν', 'ἐκτρέφω', 'V-AAI-3S'), row('μακρότητα', 'μακρότης', 'N-ASF'), row('μακρότητα', 'μακρότης', 'N-DSF'), row('αὐταί', 'αὐτός', 'P-NPF'), row('ἐλίπανας', 'λιπαίνω', 'V-AAI-2S')];
    const c = checkKnown('Psa.22', rows, entries);
    expect(c.outcomes).toEqual({ hit: 2, 'wrong parsing': 1, 'wrong lemma': 0, 'not mapped': 1, unknown: 1 });
    expect(offeredRight(c)).toEqual({ offered: 3, hits: 2 });
    expect(c.byKind.get('N')).toEqual({ words: 2, hits: 1, offered: 2 });
    expect(c.misses).toEqual([{ form: 'μακρότητα', tagnt: nfc('μακρότης/N-DSF'), readings: [nfc('μακρότης/N-ASF')], outcome: 'wrong parsing' }]);
  });

  it('counts the coverage: forms asked and known, readings and how many mapped, the rest by reason, and the forms none of whose readings mapped', () => {
    const c = coverageOf(entries.values());
    expect(c).toMatchObject({ asked: 7, known: 6, readings: 8, mapped: 5, formsMapped: 5, formsLost: 1 });
    expect([...c.unmapped]).toEqual(expect.arrayContaining([['a dialect without Attic', 2], ['a pronoun', 1]]));
    expect(c.lost.get('a pronoun')).toBe(1);
  });
});

describe('where the step is written down', () => {
  const read = (f: string): string => readFileSync(f, 'utf8');
  it('names Morpheus, its commit, the licence and what reaches the data in the derivation doc, the data README and the credits', () => {
    for (const file of ['docs/lxx-derivation.md', 'data/lxx/README.md', 'ATTRIBUTION.md']) {
      const text = read(file);
      expect(text, file).toContain('Morpheus');
      expect(text, file).toContain(MORPHEUS.commit);
      expect(text, file).toContain('MPL-2.0');
    }
    expect(read('docs/lxx-derivation.md')).toMatch(/never its code/);
    expect(read('ATTRIBUTION.md')).toMatch(/build tool/);
    expect(read('.gitignore')).toContain('data/lxx/morpheus');
  });
});

describe('Morpheus’s perfects, and Morpheus asked about a form with one thin candidate (mw-u2w5klk.32)', () => {
  // Morpheus's output as the real image printed it (story mw-u2w5klk.32, the Laptop, `docker run … bin/cruncher -S` on ἐξῆρται, Συντετέλεσται, λέλυκα, γέγονεν, κέκληται, πέπτωκε)
  const segment = (s: string) => parseAnalysis(s.replaceAll('⇥', '\t'))!;
  const codesOf = (s: string, form?: string): string[] | 'unmapped' => mapAnalysis(segment(s), form)?.map((m) => `${m.lemma}/${m.code}`) ?? 'unmapped';
  const EXAIRO = 'V e)cai/rw  perf ind mp 3rd sg⇥⇥⇥perfp_r,airw';
  const LELYKA = 'V lu/w  perf ind act 1st sg⇥⇥⇥perf_act,reg_conj';
  const GEGONEN = 'V gi/gnomai  perf ind act 3rd sg⇥⇥nu_movable⇥perf_act';

  it('maps a perfect: TAGNT’s R, with the voice letters of a middle or passive; ἐξῆρται (Nah 2:1) is ἐξαίρω V-RPI-3S', () => {
    expect(codesOf(EXAIRO, 'ἐξῆρται')).toEqual([nfc('ἐξαίρω/V-RPI-3S'), nfc('ἐξαίρω/V-RMI-3S')]);
    expect(codesOf('P lu/w  perf part mp masc nom sg⇥⇥⇥perfp_vow,reg_conj')).toEqual([nfc('λύω/V-RPP-NSM'), nfc('λύω/V-RMP-NSM')]);
    expect(codesOf('V lu/w  perf inf mp⇥⇥⇥perfp_vow,reg_conj')).toEqual([nfc('λύω/V-RPN'), nfc('λύω/V-RMN')]);
    expect(codesOf('V pi/ptw  perf imperat act 2nd sg⇥⇥⇥perf_act,o_stem', 'πέπτωκε')).toEqual([nfc('πίπτω/V-RAM-2S')]);
  });

  it('tells a first perfect from a second by the form: with a κ before its ending it is R, without one R and 2R (Morpheus’s perf_act holds both)', () => {
    expect(codesOf(LELYKA, 'λέλυκα')).toEqual([nfc('λύω/V-RAI-1S')]);
    expect(codesOf(GEGONEN, 'γέγονεν')).toEqual([nfc('γίγνομαι/V-RAI-3S'), nfc('γίγνομαι/V-2RAI-3S')]);
    expect(codesOf(GEGONEN)).toEqual([nfc('γίγνομαι/V-RAI-3S'), nfc('γίγνομαι/V-2RAI-3S')]);
    expect(codesOf('P a)kou/w  perf part act masc nom sg⇥⇥⇥perf_act', 'ἀκηκοώς')).toEqual([nfc('ἀκούω/V-RAP-NSM'), nfc('ἀκούω/V-2RAP-NSM')]);
    // a middle or passive perfect is R only: TAGNT's second perfect passive is six words
    expect(codesOf('V gra/fw  perf ind mp 3rd sg⇥⇥⇥perfp_f', 'γέγραπται')).toEqual([nfc('γράφω/V-RPI-3S'), nfc('γράφω/V-RMI-3S')]);
  });

  it('gives a deponent’s perfect mp TAGNT’s N or P, not the D and O of its aorist and future', () => {
    expect(voicesOf('mp', 'R', 'δέχομαι')).toEqual(['N', 'P']);
    expect(voicesOf('mp', 'R', 'λύω')).toEqual(['P', 'M']);
    expect(voicesOf('act', 'R', 'λύω')).toEqual(['A']);
    expect(voicesOf('mp', 'A', 'δέχομαι')).toEqual(['D', 'O']);
    expect(codesOf('V de/xomai  perf ind mp 3rd sg⇥⇥⇥perfp_c', 'δέδεκται')).toEqual([nfc('δέχομαι/V-RNI-3S'), nfc('δέχομαι/V-RPI-3S')]);
  });

  it('still leaves out a pluperfect and a future perfect, and a perfect in a dialect without Attic or unaugmented', () => {
    expect(codesOf('V lu/w  plup ind act 3rd sg⇥attic epic⇥contr⇥perf_act,reg_conj')).toBe('unmapped');
    expect(codesOf('V lu/w  futperf ind mp 3rd sg⇥⇥⇥perfp_vow')).toBe('unmapped');
    expect(codesOf('V gi/gnomai  perf ind act 3rd pl⇥epic doric aeolic⇥unaugmented⇥perf_act')).toBe('unmapped');
    expect(unmappedWhy(segment('V lu/w  plup ind act 3rd sg⇥attic epic⇥contr⇥perf_act,reg_conj'))).toBe('pluperfect');
  });

  it('gives formOf the form it was asked about: λέλυκα is R, γέγονεν R and 2R', () => {
    const entry = (beta: string, seg: string) => parseCruncher(`${beta}\n<NL>${seg.replaceAll('⇥', '\t')}</NL>\n`)[0];
    expect(formOf(entry('le/luka', LELYKA))).toEqual({ analyses: [{ lemma: nfc('λύω'), code: 'V-RAI-1S' }], unmapped: 0 });
    expect(formOf(entry('ge/gonen', GEGONEN)).analyses.map((m) => m.code)).toEqual(['V-2RAI-3S', 'V-RAI-3S']);
  });

  it('keeps a cache made by an older mapping out of the way: a file with no current mapping marker is asked again, whole', () => {
    const dir = tmp();
    const file = morpheusCacheFile(dir, 'nah');
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, 'form\tanalyses\nἐξῆρται\tunmapped\n');
    const calls: string[][] = [];
    const engine: MorpheusEngine = { unavailable: () => undefined, crunch: (forms) => (calls.push([...forms]), `${forms[0]}\n<NL>${EXAIRO.replaceAll('⇥', '\t')}</NL>\n`) };
    const cache = ensureCache(engine, dir, 'nah', ['ἐξῆρται'], () => {}, { said: false });
    expect(calls).toHaveLength(1);
    expect(cache.get(nfc('ἐξῆρται'))!.analyses.map((m) => m.code)).toEqual(['V-RMI-3S', 'V-RPI-3S']);
    expect(readFileSync(file, 'utf8')).toContain(`# mapping ${MAPPING_VERSION}`);
    ensureCache(engine, dir, 'nah', ['ἐξῆρται'], () => {}, { said: false });
    expect(calls).toHaveLength(1);
    // and with Morpheus out of reach the older cache is still what is read
    const old = morpheusCacheFile(dir, 'old');
    writeFileSync(old, 'form\tanalyses\nἐξῆρται\tunmapped\n');
    const off: MorpheusEngine = { unavailable: () => 'no docker', crunch: () => '' };
    expect(ensureCache(off, dir, 'old', ['ἀλλο'], () => {}, { said: false }).get(nfc('ἐξῆρται'))).toEqual({ analyses: [], unmapped: 1 });
  });

  describe('weighing Morpheus’s readings against the one thin candidate of the rules', () => {
    const rule = (lemma: string, morph: string, extra: Partial<WordCandidate> = {}): WordCandidate => ({ lemma: nfc(lemma), morph, support: 33, share: 1, via: ['a rule'], stemSupport: 0, ...extra });
    const m = (lemma: string, code: string) => ({ lemma: nfc(lemma), code });
    const shown = (cs: readonly WordCandidate[] | undefined) => cs?.map((c) => `${c.lemma} ${c.morph}${c.source ? `/${c.source}` : ''}${c.beside ? '+' : ''}`);

    it('leaves the word as it is when Morpheus does not know the form, gave no reading the mapping covers, or reads what the rule reads', () => {
      const lone = [rule('ἐξαρτάω', 'V-IAI-3S')];
      expect(weighMorpheus(lone, undefined)).toBeUndefined();
      expect(weighMorpheus(lone, { analyses: [], unmapped: 0 })).toBeUndefined();
      expect(weighMorpheus(lone, { analyses: [], unmapped: 2 })).toBeUndefined();
      expect(weighMorpheus(lone, { analyses: [m('ἐξαρτάω', 'V-IAI-3S'), m('ἐξαρτάω', 'V-IMI-3S')], unmapped: 0 })).toBeUndefined();
      // the lemma by its letters, accents off
      expect(weighMorpheus(lone, { analyses: [m('εξαρτάω', 'V-IAI-3S')], unmapped: 1 })).toBeUndefined();
    });

    it('keeps Morpheus’s common word when the rule’s candidate is a name of the same letters and parsing (the name Βλάστος N-GSM is not βλαστός N-GSM), and his name is still the common word’s reading', () => {
      const name = [rule('Βλάστος', 'N-GSM')];
      const got = weighMorpheus(name, { analyses: [m('βλαστός', 'N-GSM'), m('βλαστός', 'N-DSM')], unmapped: 0 })!;
      expect(got.note).toBe(NOTE_MORPHEUS_BESIDE);
      expect(shown(got.candidates)).toEqual(['Βλάστος N-GSM', 'βλαστός N-GSM/morpheus+', 'βλαστός N-DSM/morpheus+']);
      // the other way, Morpheus's name reads what the common word's rule reads
      expect(weighMorpheus([rule('βλαστός', 'N-GSM')], { analyses: [m('Βλάστος', 'N-GSM')], unmapped: 0 })).toBeUndefined();
    });

    it('sets the rule’s candidate aside for Morpheus’s readings when Morpheus knows the form whole and shares neither its lemma nor its parsing (ἐξῆρται)', () => {
      const lone = [rule('ἐξαρτάω', 'V-IAI-3S'), rule('ἐξαρτάω', 'V-IAI-3S', { beside: true })];
      const got = weighMorpheus(lone, { analyses: [m('ἐξαίρω', 'V-RMI-3S'), m('ἐξαίρω', 'V-RPI-3S')], unmapped: 0 })!;
      expect(shown(got.candidates)).toEqual(['ἐξαίρω V-RMI-3S/morpheus', 'ἐξαίρω V-RPI-3S/morpheus']);
      expect(got.note).toBe(NOTE_MORPHEUS_OVER);
      expect(got.candidates.every((c) => c.support === 0 && c.share === 0 && c.replaces === true)).toBe(true);
    });

    it('does not set the rule’s candidate aside for a reading that is not a perfect, though Morpheus knows the form whole: Swete’s δουλίαν is the noun, and Morpheus reads the adjective δούλιος', () => {
      const got = weighMorpheus([rule('δουλεία', 'N-ASF')], { analyses: [m('δούλιος', 'A-ASF')], unmapped: 0 })!;
      expect(got.note).toBe(NOTE_MORPHEUS_BESIDE);
      expect(shown(got.candidates)).toEqual(['δουλεία N-ASF', 'δούλιος A-ASF/morpheus+']);
      // nor for a perfect beside readings of other tenses
      expect(weighMorpheus([rule('ἐξαρτάω', 'V-IAI-3S')], { analyses: [m('ἐξαίρω', 'V-RPI-3S'), m('ἐξαίρω', 'V-FPI-3S')], unmapped: 0 })!.note).toBe(NOTE_MORPHEUS_BESIDE);
    });

    it('lists Morpheus’s readings before a lone candidate of analogy, which is a guess at a stem where Morpheus’s is a lexicon’s analysis of the form (δύνησθε: V-PNS-2P first, not the aorist V-2ADS-2P by analogy)', () => {
      const guess = rule('δύναμαι', 'V-2ADS-2P', { support: 3, analogy: true, stemSupport: undefined });
      const got = weighMorpheus([guess], { analyses: [m('δύναμαι', 'V-PNS-2P'), m('δύω', 'V-PMS-2P')], unmapped: 0 })!;
      expect(got.note).toBe(NOTE_MORPHEUS_BESIDE);
      expect(shown(got.candidates)).toEqual(['δύναμαι V-PNS-2P/morpheus+', 'δύω V-PMS-2P/morpheus+', 'δύναμαι V-2ADS-2P']);
      // the guess stays the word's own reading and the only one: the word is still a thin lone one for the agreement check and the address rule
      expect(isThinLone(got.candidates)).toBe(true);
      // an ending rule's candidate keeps its place first
      expect(shown(weighMorpheus([rule('γίνομαι', 'V-AMI-3S')], { analyses: [m('γίγνομαι', 'V-AMI-3S')], unmapped: 0 })!.candidates)).toEqual(['γίνομαι V-AMI-3S', 'γίγνομαι V-AMI-3S/morpheus+']);
    });

    it('puts Morpheus’s readings beside the rule’s when it left a reading out, or shares the rule’s lemma (a spelling it writes otherwise) or its parsing', () => {
      const lone = [rule('γίνομαι', 'V-AMI-3S')];
      for (const form of [
        { analyses: [m('ἐξαίρω', 'V-RPI-3S')], unmapped: 1 },
        { analyses: [m('γίγνομαι', 'V-AMI-3S')], unmapped: 0 },
        { analyses: [m('γίνομαι', 'V-FMI-3S')], unmapped: 0 },
      ]) {
        const got = weighMorpheus(lone, form)!;
        expect(got.note).toBe(NOTE_MORPHEUS_BESIDE);
        // Morpheus's readings are marked beside, as analogy's are: the check and the address rule do not read them, and the word is still a thin lone one
        expect(shown(got.candidates)).toEqual(['γίνομαι V-AMI-3S', ...form.analyses.map((a) => `${a.lemma} ${a.code}/morpheus+`)]);
        expect(isThinLone(got.candidates)).toBe(true);
      }
    });
  });

  describe('through derive.ts, as the Laptop runs it (Nah 2:1, a perfect the rules read as ἐξαρτάω V-IAI-3S)', () => {
    const row = (ref: string, form: string, strong: string, morph: string, lemma: string): string => `${ref}=NKO\t${form} (x)\tgloss\t${strong}=${morph}\t${lemma}=gloss\tNA28+`;
    // the rule -ι for -ω V-IAI-3S, augment undone, from the imperfects of four verbs in -εω (stems in ε), none in -α: the thin lone candidate ἐξαρτάω has stem support 0
    const rows = [
      row('Mrk.6.20#14', 'ἐποίει', 'G4160', 'V-IAI-3S', 'ποιέω'),
      row('Mrk.2.2#20', 'ἐλάλει', 'G2980', 'V-IAI-3S', 'λαλέω'),
      row('Mrk.12.41#9', 'ἐθεώρει', 'G2334', 'V-IAI-3S', 'θεωρέω'),
      row('Mrk.14.11#9', 'ἐζήτει', 'G2212', 'V-IAI-3S', 'ζητέω'),
      row('Mat.1.1#5', 'τοῦ', 'G3588', 'T-GSM', 'ὁ'),
    ];
    const lexicon = [
      'G5368\tG5368 =\tG5368\tφιλέω\tphileō\tG:V\tto love',
      'G1821\tG1821G =\tG1821G\tἐξαρτάω\texartaō\tG:V\tto hang',
      'G1808\tG1808 =\tG1808\tἐξαίρω\texairō\tG:V\tto remove',
      'G4160\tG4160 =\tG4160\tποιέω\tpoieō\tG:V\tto do',
      'G2980\tG2980 =\tG2980\tλαλέω\tlaleō\tG:V\tto speak',
      'G2334\tG2334 =\tG2334\tθεωρέω\ttheōreō\tG:V\tto watch',
      'G2212\tG2212 =\tG2212\tζητέω\tzēteō\tG:V\tto seek',
      'G3588\tG3588 =\tG3588\tὁ\tho\tG:T\tthe',
    ];
    const verses: Array<[string, string[]]> = [
      ['Nah.2:1', ['ἐξῆρται.']],
      ['Gen.37:4', ['ὁ', 'πατὴρ', 'ἐφίλει']],
    ];
    const starts: string[] = [];
    const lines: string[] = [];
    for (const [verse, ws] of verses) {
      starts.push(`${lines.length + 1}\t${verse}`);
      for (const w of ws) lines.push(`${lines.length + 1}\t${w}`);
    }
    const input: DeriveInput = { versification: starts.join('\n'), words: lines.join('\n'), tagnt: [rows.join('\n')], tbesg: lexicon.join('\n') };
    // what the image printed for it (the same bytes, captured): cruncher echoes the form, then its segments
    const engine = (calls: string[][] = []): MorpheusEngine => ({
      unavailable: () => undefined,
      crunch(forms) {
        calls.push([...forms]);
        return forms.map((f) => (f === toBeta('ἐξῆρται') ? `${f}\n<NL>${EXAIRO.replaceAll('⇥', '\t')}</NL>\n` : '')).join('');
      },
    });
    const wordOf = (result: BookResult, display: string) => {
      const w = result.words.find((x) => nfc(x.display) === nfc(display))!;
      return [...result.derived, ...result.pending].find((x) => x.ref === w.ref)!;
    };

    it('is pending on ἐξαρτάω V-IAI-3S, the thin lone candidate, with Morpheus off (the guard)', async () => {
      const off = await runDerive(['--book', 'nah', '--no-morpheus'], { input, outDir: tmp(), morpheus: engine() });
      const w = wordOf(off, 'ἐξῆρται.');
      expect(isDerived(w)).toBe(false);
      // the candidates the layers have are as they were; the perfect passive of ἐξαίρω is beside them, a reading nothing depends on (story mw-u2w5klk.379)
      expect(w.candidates.filter((c) => !c.beside).map((c) => `${c.lemma} ${c.morph}`)).toEqual([nfc('ἐξαρτάω V-IAI-3S')]);
      expect(w.candidates.filter((c) => c.beside).map((c) => `${c.lemma} ${c.morph}`)).toEqual([nfc('ἐξαίρω V-RPI-3S'), nfc('ἐξαίρω V-RMI-3S')]);
      expect(w.notes).toContain(NOTE_THIN);
      const gen = await runDerive(['--book', 'gen', '--no-morpheus'], { input, outDir: tmp() });
      expect(isDerived(wordOf(gen, 'ἐφίλει'))).toBe(true);
    });

    it('asks Morpheus about ἐξῆρται and reads it ἐξαίρω V-RPI-3S, never ἐξαρτάω; a word the rules settled is not asked', async () => {
      const calls: string[][] = [];
      const outDir = tmp();
      const result = await runDerive(['--book', 'nah'], { input, outDir, morpheus: engine(calls) });
      expect(calls).toHaveLength(1);
      expect(calls[0].map(fromBeta).map(nfc)).toEqual([nfc('ἐξῆρται')]);
      const w = wordOf(result, 'ἐξῆρται.');
      expect(isDerived(w)).toBe(false);
      expect(w.candidates.map((c) => `${c.lemma} ${c.morph}`)).toEqual([nfc('ἐξαίρω V-RMI-3S'), nfc('ἐξαίρω V-RPI-3S')]);
      expect(w.candidates.every((c) => c.source === 'morpheus')).toBe(true);
      expect(w.notes).toContain(NOTE_MORPHEUS_OVER);
      expect(w.notes).not.toContain(NOTE_THIN);
      expect(w.notes).not.toContain(NOTE_BESIDE);
      expect(readFileSync(join(outDir, 'pending', 'nah.tsv'), 'utf8')).toMatch(/ἐξαίρω\/V-RPI-3S\/morpheus/);
      expect(readFileSync(join(outDir, 'pending', 'nah.tsv'), 'utf8')).not.toMatch(/ἐξαρτάω/);
      // ἐφίλει is settled by the rules, with a stem support of 4 (Gen 37:4): nothing of it is asked
      const gen = await runDerive(['--book', 'gen'], { input, outDir, morpheus: engine(calls) });
      expect(isDerived(wordOf(gen, 'ἐφίλει'))).toBe(true);
      expect(calls.flat().map(fromBeta).map(nfc)).not.toContain(nfc('ἐφίλει'));
      // cached: the next run of Nahum asks nothing
      const asked = calls.length;
      await runDerive(['--book', 'nah'], { input, outDir, morpheus: engine(calls) });
      expect(calls).toHaveLength(asked);
    });

    it('counts the words that took Morpheus’s readings, the thin lone ones with the rest', async () => {
      const log: string[] = [];
      await runDerive(['--book', 'nah'], { input, outDir: tmp(), morpheus: engine(), log: (l) => log.push(l) });
      expect(log).toContain('Morpheus gave 1 words candidates');
    });
  });
});


describe('what the listing lacked (mw-u2w5klk.287): the readings of the Psalms batches that had to be guessed', () => {
  // Morpheus's output as the real image printed it (the Laptop, `bin/cruncher -S` on the forms of Psalms 5 to 148, story mw-u2w5klk.287)
  const segment = (s: string) => parseAnalysis(s.replaceAll('⇥', '\t'))!;
  const read = (s: string, form: string): string[] | 'unmapped' => mapAnalysis(segment(s), form)?.map((m) => `${m.lemma}/${m.code}`) ?? 'unmapped';
  const entry = (form: string, ...segments: string[]) => formOf({ input: toBeta(form)!, raws: segments.map(segment) }).analyses.map((m) => `${m.lemma}/${m.code}`);

  describe('Morpheus’s mapping', () => {
    it('a future middle in -ει (2nd sg) is also the future active, 3rd sg: πνεύσει (Ps 147:7) has the active in no row of Morpheus', () => {
      expect(entry('πνεύσει', 'V pne/w  fut ind mid 2nd sg⇥⇥⇥reg_fut,ev_stem')).toEqual([nfc('πνέω/V-FAI-3S'), nfc('πνέω/V-FMI-2S')]);
      // not a middle in -ῃ, nor another person, nor a present
      expect(read('V pne/w  fut ind mid 2nd sg⇥⇥⇥reg_fut,ev_stem', 'πνεύσῃ')).toEqual([nfc('πνέω/V-FMI-2S')]);
      expect(read('V pne/w  fut ind mid 3rd sg⇥⇥⇥reg_fut,ev_stem', 'πνεύσεται')).toEqual([nfc('πνέω/V-FMI-3S')]);
    });

    it('an athematic aorist (emi_aor, ami_aor, ath_secondary, irreg_mi) is TAGNT’s second aorist: θές, ὑποστῇ, παρῇς', () => {
      expect(read('V ti/qhmi  aor imperat act 2nd sg⇥⇥⇥emi_aor', 'θές')).toEqual([nfc('τίθημι/V-2AAM-2S')]);
      expect(entry('ὑποστῇ', 'V u(fi/sthmi  aor subj mid 2nd sg⇥⇥contr⇥ami_aor', 'V u(fi/sthmi  aor subj act 3rd sg⇥⇥contr⇥ami_aor')).toEqual([nfc('ὑφίστημι/V-2AAS-3S'), nfc('ὑφίστημι/V-2AMS-2S')]);
      expect(entry('παρῇς', 'V pari/hmi  aor subj act 2nd sg⇥⇥⇥ath_secondary', 'V pari/hmi  aor subj act 2nd sg⇥⇥⇥irreg_mi')).toEqual([nfc('παρίημι/V-2AAS-2S')]);
      expect(read('V ti/qhmi  aor part mid masc nom sg⇥⇥⇥ath_secondary'.replace('V ti', 'P ti'), 'θέμενος')).toEqual([nfc('τίθημι/V-2AMP-NSM')]);
    });

    it('the κ-aorist indicative active of τίθημι, δίδωμι and ἵημι is also the first aorist: ἔθηκα is V-AAI-1S and V-2AAI-1S', () => {
      expect(read('V ti/qhmi  aor ind act 1st sg⇥⇥⇥emi_aor', 'ἔθηκα')).toEqual([nfc('τίθημι/V-AAI-1S'), nfc('τίθημι/V-2AAI-1S')]);
      expect(read('V ti/qhmi  aor ind act 1st sg⇥⇥⇥emi_aor', 'ἔθετο'.replace('ἔθετο', 'ἔθεμεν'))).toEqual([nfc('τίθημι/V-2AAI-1S')]);
    });

    it('a contract verb’s present subjunctive in -ᾷ is also its indicative: ἐφορᾷ (Ps 137:6) is V-PAI-3S (Morpheus prints the indicative of an α-verb as epic only)', () => {
      expect(entry('ἐφορᾷ', 'V e)fora/w  pres subj act 3rd sg⇥⇥contr⇥aw_pr,aw_denom', 'V e)fora/w  pres ind act 3rd sg⇥epic⇥contr⇥aw_pr,aw_denom')).toEqual([nfc('ἐφοράω/V-PAI-3S'), nfc('ἐφοράω/V-PAS-3S')]);
      expect(read('V e)fora/w  pres subj mp 2nd sg⇥⇥contr⇥aw_pr,aw_denom', 'ἐφορᾷ')).toEqual([nfc('ἐφοράω/V-PPS-2S'), nfc('ἐφοράω/V-PMS-2S'), nfc('ἐφοράω/V-PPI-2S'), nfc('ἐφοράω/V-PMI-2S')]);
      // an ο-verb: the 2nd and 3rd singular active are one form (δηλοῖς, δηλοῖ), the 1st is not (δηλῶ is the same, but δηλοῦμεν is not δηλῶμεν)
      expect(read('V dhlo/w  pres subj act 3rd sg⇥⇥contr⇥ow_pr,ow_denom', 'δηλοῖ')).toEqual([nfc('δηλόω/V-PAS-3S'), nfc('δηλόω/V-PAI-3S')]);
      expect(read('V dhlo/w  pres subj act 1st pl⇥⇥contr⇥ow_pr,ow_denom', 'δηλῶμεν')).toEqual([nfc('δηλόω/V-PAS-1P')]);
      // an ε-verb’s subjunctive is not its indicative (ποιῇ, ποιεῖ)
      expect(read('V poie/w  pres subj act 3rd sg⇥⇥contr⇥ew_pr,ew_denom', 'ποιῇ')).toEqual([nfc('ποιέω/V-PAS-3S')]);
    });

    it('already offered, and kept so: the two-ending adjective’s feminine (ταλαίπωρος), διαιρέσεις’ accusative, κάτω and βοῦς', () => {
      expect(entry('ταλαίπωρος', 'N talai/pwros  masc/fem nom sg⇥⇥⇥os_on')).toEqual([nfc('ταλαίπωρος/A-NSF'), nfc('ταλαίπωρος/A-NSM')]);
      expect(entry('διαιρέσεις', 'N diai/resis  fem nom/acc pl⇥attic⇥⇥is_ews')).toEqual([nfc('διαίρεσις/N-APF'), nfc('διαίρεσις/N-NPF')]);
      expect(entry('κάτω', 'N ka/tw  ⇥⇥indeclform⇥adverb')).toEqual([nfc('κάτω/ADV')]);
      expect(entry('βοῦς', 'N bou=s  masc/fem acc pl⇥attic⇥indeclform⇥irreg_decl3')).toEqual([nfc('βοῦς/N-APF'), nfc('βοῦς/N-APM')]);
    });
  });

  describe('completeReadings: what the listing adds to a word still waiting', () => {
    const cand = (lemma: string, morph: string, extra: Partial<WordCandidate> = {}): WordCandidate => ({ lemma: nfc(lemma), morph, support: 5, share: 1, via: ['a rule'], ...extra });
    const pend = (ref: string, candidates: WordCandidate[], notes: string[] = ['not in the New Testament: for the parser']) => ({ ref, candidates, notes });
    const m = (lemma: string, code: string) => ({ lemma: nfc(lemma), code });
    const cache = (forms: Record<string, Array<{ lemma: string; code: string }>>) => new Map(Object.entries(forms).map(([f, analyses]) => [nfc(f), { analyses, unmapped: 0 }]));
    const forms = (ws: Record<string, string>) => (ref: string) => nfc(ws[ref]);
    const shown = (w: { candidates: readonly WordCandidate[] }) => w.candidates.map((c) => `${c.lemma} ${c.morph}${c.source ? `/${c.source}` : ''}${c.beside ? '+' : ''}`);

    it('puts Morpheus’s readings beside the rules’ on a word not in the New Testament: ταλαίπωρος has its feminine, ἐγκαταλίπῃς its second aorist, διαιρέσεις its accusative', () => {
      const outs = [
        pend('a', [cand('ταλαίπωρος', 'A-NSM')]),
        pend('b', [cand('ἐγκαταλείπω', 'V-PAS-2S'), cand('ἐγκαταλείπω', 'V-RAS-2S', { support: 1 })]),
        pend('c', [cand('διαίρεσις', 'N-NPF')]),
      ];
      const got = completeReadings(
        outs,
        forms({ a: 'ταλαίπωρος', b: 'ἐγκαταλίπῃς', c: 'διαιρέσεις' }),
        cache({
          ταλαίπωρος: [m('ταλαίπωρος', 'A-NSF'), m('ταλαίπωρος', 'A-NSM')],
          ἐγκαταλίπῃς: [m('ἐγκαταλείπω', 'V-2AAS-2S')],
          διαιρέσεις: [m('διαίρεσις', 'N-APF'), m('διαίρεσις', 'N-NPF'), m('διαίρεσις', 'N-VPF')],
        }),
      );
      expect(shown(got[0])).toEqual(['ταλαίπωρος A-NSM', 'ταλαίπωρος A-NSF/morpheus+']);
      expect(shown(got[1])).toEqual(['ἐγκαταλείπω V-PAS-2S', 'ἐγκαταλείπω V-RAS-2S', 'ἐγκαταλείπω V-2AAS-2S/morpheus+']);
      expect(shown(got[2])).toEqual(['διαίρεσις N-NPF', 'διαίρεσις N-APF/morpheus+', 'διαίρεσις N-VPF/morpheus+']);
      expect(got[0].notes).toContain(NOTE_COMPLETED);
    });

    it('lists Morpheus’s readings before candidates that are all analogy’s guesses (φείσησθε, Gen 45:20), after the ending rules’ (ἐγκαταλίπῃς above)', () => {
      const outs = [pend('a', [cand('φείδομαι', 'V-AMS-2P', { support: 1, analogy: true })])];
      const got = completeReadings(outs, forms({ a: 'φείσησθε' }), cache({ φείσησθε: [m('φείδομαι', 'V-ADS-2P')] }));
      expect(shown(got[0])).toEqual(['φείδομαι V-ADS-2P/morpheus+', 'φείδομαι V-AMS-2P']);
      expect(got[0].notes).toContain(NOTE_COMPLETED);
    });

    it('gives a word the New Testament shows only a reading of a lemma it already has: ταλαίπωρος (Rev 3:17) has its feminine, and Morpheus’s other lemmas stay out', () => {
      const shownWord = pend('a', [cand('ταλαίπωρος', 'A-NSM', { support: 2 })], ['agreement break: an article and the word after it: for the model']);
      const got = completeReadings([shownWord], forms({ a: 'ταλαίπωρος' }), cache({ ταλαίπωρος: [m('ταλαίπωρος', 'A-NSF'), m('ταλαίπωρος', 'A-NSM'), m('ταλαιπωρία', 'N-NSF')] }));
      expect(shown(got[0])).toEqual(['ταλαίπωρος A-NSM', 'ταλαίπωρος A-NSF/morpheus+']);
    });

    it('leaves alone a word the New Testament shows (its counts are better than a second method’s), a word with no cache row, and a settled word', () => {
      const seen = pend('a', [cand('ὁ', 'T-NSM', { support: 100 })], ['several analyses: for the model']);
      const unknown = pend('b', [cand('κύριος', 'N-ASM')]);
      const settled = { ref: 'c', lemma: nfc('λόγος'), morph: 'N-NSM', layer: 1 as const, confidence: 1, candidates: [], notes: [] };
      const got = completeReadings([seen, unknown, settled], forms({ a: 'οἱ', b: 'κύριον', c: 'λόγος' }), cache({ οἱ: [m('ἡ', 'T-NSF'), m('ὁ', 'T-NSM')], λόγος: [m('λόγος', 'N-VSM')] }));
      expect(got[0].candidates).toHaveLength(1);
      expect(got[1].candidates).toHaveLength(1);
      expect(got[2]).toBe(settled);
    });

    it('gives a word whose only candidates are names (βόες read as Βοόζ) Morpheus’s readings too', () => {
      const got = completeReadings([pend('a', [cand('Βοόζ', 'N-NSM'), cand('Βοόζ', 'N-ASM')], ['several analyses: for the model', 'a name in the New Testament'])], forms({ a: 'βόες' }), cache({ βόες: [m('βοῦς', 'N-NPF'), m('βοῦς', 'N-NPM')] }));
      expect(shown(got[0])).toEqual(['Βοόζ N-NSM', 'Βοόζ N-ASM', 'βοῦς N-NPF/morpheus+', 'βοῦς N-NPM/morpheus+', 'βοῦς N-VPF+', 'βοῦς N-VPM+']);
    });

    it('offers the vocative beside a nominative plural or neuter of a word still waiting (a list of addresses, Ps 148:3 to 148:12), once and never over a reading it has', () => {
      const got = completeReadings(
        [
          pend('a', [cand('ἄστρον', 'N-NPN'), cand('ἄστρον', 'N-APN', { support: 0 })], ['shared ending: neuter nominative and accusative: for the agreement check or the model']),
          pend('b', [cand('ἡμέρα', 'N-NPF')]),
          pend('c', [cand('ὑψηλός', 'A-NPN'), cand('ὑψηλός', 'A-VPN')]),
          pend('d', [cand('σκεῦος', 'N-NSN')]),
          pend('e', [cand('λόγος', 'N-NSM')]),
          pend('f', [cand('ὁ', 'T-NPN', { support: 3 }), cand('τις', 'X-NPN', { support: 1 })]),
        ],
        forms({ a: 'ἄστρα', b: 'ἡμέραι', c: 'ὑψηλά', d: 'σκεῦος', e: 'λόγος', f: 'τά' }),
      );
      expect(shown(got[0])).toEqual(['ἄστρον N-NPN', 'ἄστρον N-APN', 'ἄστρον N-VPN+']);
      expect(shown(got[1])).toEqual(['ἡμέρα N-NPF', 'ἡμέρα N-VPF+']);
      expect(shown(got[2])).toEqual(['ὑψηλός A-NPN', 'ὑψηλός A-VPN', 'ὑψηλός A-APN+']);
      expect(shown(got[3])).toEqual(['σκεῦος N-NSN', 'σκεῦος N-VSN+', 'σκεῦος N-ASN+']);
      // a masculine singular has a vocative of its own, and not the nominative’s
      expect(shown(got[4])).toEqual(['λόγος N-NSM']);
      expect(shown(got[5])).toEqual(['ὁ T-NPN', 'τις X-NPN', 'ὁ T-VPN+', 'τις X-VPN+']);
    });

    it('does not offer a vocative that another lemma’s candidate already is (the listing’s lemma-less row would be ambiguous)', () => {
      const got = completeReadings([pend('a', [cand('ἀρχή', 'N-NPF'), cand('ἀρχή', 'N-VPF', { source: 'morpheus' }), cand('ἄρχω', 'N-VPF')])], forms({ a: 'ἀρχαί' }));
      expect(shown(got[0])).toEqual(['ἀρχή N-NPF', 'ἀρχή N-VPF/morpheus', 'ἄρχω N-VPF']);
    });

    it('reads a lemma the Septuagint writes feminine though the lexicon says masculine: σχοῖνος (Ps 138:3, the line)', () => {
      const got = completeReadings([pend('a', [cand('σχοῖνος', 'N-ASM', { support: 297 })], ['not in the New Testament: for the parser'])], forms({ a: 'σχοῖνον' }));
      expect(shown(got[0])).toEqual(['σχοῖνος N-ASM', 'σχοῖνος N-ASF+']);
    });

    it('lists a TAGNT possessive of ἐγώ or σύ as the personal pronoun with its count, never the lemma with an S- tag: Dan 8:2#9 ἐμοῦ was S-1SGSN only, and the choices guessed P-1GS 85 times (mw-u2w5klk.391, .393)', () => {
      const got = completeReadings(
        [
          pend('a', [cand('ἐγώ', 'S-1SGSN', { support: 111 }), cand('ἐμός', 'S-1SGSN', { support: 3 }), cand('ἐγώ', 'S-1SGSM', { support: 0 })], ['not in the New Testament: for the parser']),
          pend('b', [cand('σύ', 'S-2SGSN', { support: 40 })]),
          pend('c', [cand('ἐγώ', 'S-1SGSN', { support: 5 }), cand('ἐγώ', 'P-1GS', { support: 9 })]),
          pend('d', [cand('ἐμός', 'S-1SGSN', { support: 3 })]),
          pend('e', [cand('ἐγώ', 'S-1PGPM', { support: 7 }), cand('σύ', 'S-2SDSF', { support: 2 }), cand('σύ', 'S-2PAPN', { support: 1 }), cand('ἐγώ', 'S-1SAPN', { support: 4 })]),
        ],
        forms({ a: 'ἐμοῦ', b: 'σου', c: 'μου', d: 'ἐμοῦ', e: 'ἡμῶν' }),
      );
      // the count stays with the pronoun; the possessive of ἐμός is its own; the twin ἐγώ S-1SGSM (the same form, count 0) is the same reading
      expect(got[0].candidates.map((c) => `${c.lemma} ${c.morph} ${c.support}`)).toEqual(['ἐγώ P-1GS 111', 'ἐμός S-1SGSN 3', 'ἐμός S-1SGSM 0']);
      expect(shown(got[1])).toEqual(['σύ P-2GS']);
      // already there: one reading, the larger count
      expect(got[2].candidates.map((c) => `${c.lemma} ${c.morph} ${c.support}`)).toEqual(['ἐγώ P-1GS 9']);
      expect(shown(got[3])).toEqual(['ἐμός S-1SGSN', 'ἐμός S-1SGSM+']);
      // the other cases and numbers of the pair
      expect(shown(got[4])).toEqual(['ἐγώ P-1GP', 'σύ P-2DS', 'σύ P-2AP', 'ἐγώ P-1AS']);
      for (const w of got) for (const c of w.candidates) expect(/^S-/.test(c.morph) && ['ἐγώ', 'σύ'].includes(c.lemma)).toBe(false);
    });

    it.each([
      ['ἐμοῦ', 'ἐγώ', 'S-1SGSN', 'ἐμός', 'ἐγώ P-1GS', ['ἐμός S-1SGSM 0']],
      ['σοῦ', 'σύ', 'S-2SGSN', 'σός', 'σύ P-2GS', ['σός S-2SGSM 0']],
      ['ἡμῶν', 'ἐγώ', 'S-1PGPM', 'ἡμέτερος', 'ἐγώ P-1GP', []],
      ['ὑμῶν', 'σύ', 'S-2PGPM', 'ὑμέτερος', 'σύ P-2GP', []],
    ])('%s lists the personal pronoun’s genitive %s beside the possessive adjective (mw-u2w5klk.365, .389, .447)', (form, lemma, code, possessive, pronoun, masculine) => {
      const [got] = completeReadings([pend('a', [cand(lemma, code, { support: 50 }), cand(possessive, code, { support: 3 })])], forms({ a: form }));
      // the personal pronoun with the count TAGNT gave the possessive tag of its lemma, the possessive adjective under its own lemma and code
      expect(got.candidates.map((c) => `${c.lemma} ${c.morph} ${c.support}`)).toEqual([`${pronoun} 50`, `${possessive} ${code} 3`, ...masculine]);
    });

    it('a choice written when the listing offered ἐγώ S-1SGSN still settles the word, and ships the personal pronoun the listing now has, never ἐγώ or σύ with an S- tag (mw-u2w5klk.393, .349.211)', () => {
      const [word] = completeReadings([pend('Dan.8:2#9', [cand('ἐγώ', 'S-1SGSN', { support: 111 }), cand('ἐμός', 'S-1SGSN', { support: 3 })])], forms({ 'Dan.8:2#9': 'ἐμοῦ' }));
      for (const row of ['Dan.8:2#9\tS-1SGSN\tἐγώ\t', 'Dan.8:2#9\tS-1SGSN\t\t']) {
        const got = applyChoices([word as never], readChoices(`ref\tparsing\tlemma\tmark\n${row}\n`));
        expect(got.refused).toEqual([]);
        expect(got.chosen.map((w) => `${w.lemma} ${w.morph} ${w.confidence}`)).toEqual(['ἐγώ P-1GS 0.8']);
      }
      // the reading it is now listed as, and the possessive of ἐμός, settle as they are named; σύ's too
      const pron = applyChoices([word as never], readChoices('ref\tparsing\tlemma\tmark\nDan.8:2#9\tP-1GS\tἐγώ\t\n'));
      expect(pron.chosen.map((w) => `${w.lemma} ${w.morph}`)).toEqual(['ἐγώ P-1GS']);
      const [you] = completeReadings([pend('Dan.8:2#10', [cand('σύ', 'S-2SGSN', { support: 40 })])], forms({ 'Dan.8:2#10': 'σου' }));
      expect(applyChoices([you as never], readChoices('ref\tparsing\tlemma\tmark\nDan.8:2#10\tS-2SGSN\tσύ\t\n')).chosen.map((w) => w.morph)).toEqual(['P-2GS']);
      // a guess that names the possessive code of ἐγώ outside the candidates (Gen 13:8#25) ships the pronoun's code, still a guess
      const guessed = applyChoices([pend('Gen.13:8#25', [cand('ἄνθρωπος', 'N-NSM', { support: 3 })]) as never], readChoices('ref\tparsing\tlemma\tmark\nGen.13:8#25\tS-1SGSN\tἐγώ\tguess\n'));
      expect(guessed.chosen.map((w) => `${w.lemma} ${w.morph} ${w.confidence}`)).toEqual(['ἐγώ P-1GS 0.4']);
      // the plural genitives, and the possessive adjective under its own lemma, which is the S- tag's own (ἐμός, ὑμέτερος)
      const [we] = completeReadings([pend('Dan.8:2#11', [cand('ἐγώ', 'S-1PGPM', { support: 7 }), cand('ἡμέτερος', 'S-1PGPM', { support: 2 })])], forms({ 'Dan.8:2#11': 'ἡμῶν' }));
      for (const [lemma, ship] of [['ἐγώ', 'ἐγώ P-1GP'], ['ἡμέτερος', 'ἡμέτερος S-1PGPM']]) {
        const got = applyChoices([we as never], readChoices(`ref\tparsing\tlemma\tmark\nDan.8:2#11\tS-1PGPM\t${lemma}\t\n`));
        expect(got.chosen.map((w) => `${w.lemma} ${w.morph}`)).toEqual([ship]);
      }
    });

    it.each([
      ['μοῦ', 'ἐγώ P-1GS'],
      ['μου', 'ἐγώ P-1GS'],
      ['σοῦ', 'σύ P-2GS'],
      ['σου', 'σύ P-2GS'],
      ['μοί', 'ἐγώ P-1DS'],
      ['μοι', 'ἐγώ P-1DS'],
      ['σοί', 'σύ P-2DS'],
      ['σοι', 'σύ P-2DS'],
      ['με', 'ἐγώ P-1AS'],
      ['σέ', 'σύ P-2AS'],
    ])('%s, the short form of ἐγώ or σύ in an accent TAGNT has no row for, lists %s beside the candidates it has (mw-u2w5klk.430: 1Sa.22:23#12 μοῦ was P-1NS, P-2NS, P-NSM and μής N-GSM)', (form, reading) => {
      const [got] = completeReadings(
        [pend('1Sa.22:23#12', [cand('μοῦ', 'P-1NS', { support: 1 }), cand('μοῦ', 'P-2NS', { support: 1 }), cand('μοῦ', 'P-NSM', { support: 1 })], ['not in the New Testament: for the parser'])],
        forms({ '1Sa.22:23#12': form }),
      );
      expect(shown(got)).toContain(`${reading}+`);
      expect(shown(got).filter((s) => s.startsWith(reading))).toHaveLength(1);
      // first (mw-u2w5klk.865), the candidates a word has kept after it: the ones this fixture gives no `rule:` reason (a rule's lemma that is the form itself is hidden, tests/unit/lxx-short-pronoun-first.test.ts)
      expect(shown(got)[0]).toBe(`${reading}+`);
      expect(shown(got).slice(1, 4)).toEqual([`μοῦ P-1NS`, `μοῦ P-2NS`, `μοῦ P-NSM`]);
    });

    it('does not offer the pronoun twice where the listing has it (TAGNT’s possessive code listed as P-1GS, or the reading already beside), and not for another word', () => {
      const [a, b, c] = completeReadings(
        [
          pend('a', [cand('ἐγώ', 'S-1SGSN', { support: 111 }), cand('ἐμός', 'S-1SGSN', { support: 3 })]),
          pend('b', [cand('ἐγώ', 'P-1GS', { support: 9 })]),
          pend('c', [cand('μῆνις', 'N-NSF', { support: 2 })]),
        ],
        forms({ a: 'μου', b: 'μοῦ', c: 'μενοῦ' }),
      );
      expect(a.candidates.map((x) => `${x.lemma} ${x.morph} ${x.support}`)).toEqual(['ἐγώ P-1GS 111', 'ἐμός S-1SGSN 3']);
      expect(b.candidates.map((x) => `${x.lemma} ${x.morph} ${x.support}`)).toEqual(['ἐγώ P-1GS 9']);
      expect(shown(c)).toEqual(['μῆνις N-NSF']);
    });
  });

  describe('the ending rules’ candidates (parse) with a lexicon that has an invented headword and a lemma with no part of speech', () => {
    const row = (form: string, lemma: string, morph: string, n: number): TagntRow => ({ book: 'Mat', chapter: 1, verse: 1, word: n, editions: 'NKO', form: nfc(form), lemma: nfc(lemma), morph, name: false });
    const rows = [
      row('ἀρχή', 'ἀρχή', 'N-NSF', 1),
      row('ἀρχῆς', 'ἀρχή', 'N-GSF', 2),
      row('κρίσεως', 'κρίσις', 'N-GSF', 3),
      row('καλή', 'καλός', 'A-NSF', 4),
      row('καλοῦ', 'καλός', 'A-GSM', 5),
      row('καλῶς', 'καλός', 'ADV', 6),
      row('καλόν', 'καλός', 'A-NSN', 7),
      row('κρείσσων', 'καλός', 'A-NSM-C', 8),
      row('καλός', 'καλός', 'A-NSM', 9),
      row('ὥρα', 'ὥρα', 'N-NSF', 10),
      row('ἔργον', 'ἔργον', 'N-NSN', 11),
      row('κύριος', 'κύριος', 'N-NSM', 12),
      row('κύριον', 'κύριος', 'N-ASM', 13),
      // the tags TAGNT gives a few forms, which the rules learn for every form with the same ending
      row('σοφός', 'σοφός', 'ADV', 14),
      row('σοφώτερος', 'σοφός', 'A-NSM-C', 15),
      row('μέγιστος', 'μέγας', 'A-NSM-S', 16),
      row('ἕτοιμος', 'ἕτοιμος', 'A-NUI', 17),
      row('σοφῶς', 'σοφός', 'ADV-I', 18),
    ];
    const lexicon = readTbesg(
      [
        'G5603\tG5603 =\tG5603\tᾠδή\tōdē\tG:N-F\tsong',
        'G9808\tG9808 =\tG9808\tᾠδός\tōdos\t\ta singer\t<b>a singer </b>, (Euripides) <br><i>contracted</i> for ἀοιδός (ML)',
        'G9001\tG9001 =\tG9001\tκατώτατος\tkatōtatos\t\tlowest',
        'G9002\tG9002 =\tG9002\tαἰνετός\tainetos\tG:A\tpraiseworthy',
      ].join('\n'),
    );
    const parser = trainParser(rows, lexicon);
    // the listing of a word the ending rules read (parse), after the junk is left out; the layers settle on parse's own candidates
    const shownP = (form: string) => {
      const pending = { ref: 'x', candidates: parse(nfc(form), parser) as WordCandidate[], notes: ['not in the New Testament: for the parser'] };
      return completeReadings([pending], () => nfc(form), undefined, parser)[0].candidates.filter((c) => !c.beside).map((c) => `${c.lemma} ${c.morph}`);
    };
    it('the ending rules themselves are as they were: parse still has the junk, so no word the layers settle changes its answer', () => {
      expect(parse(nfc('ᾠδὴ'), parser).some((c) => c.lemma === nfc('ᾠδός'))).toBe(true);
    });

    it('offers the real headword and not the invented one beside it: ᾠδή (Ps 131:1), never ᾠδός, which TBESG gives no part of speech and no New Testament word', () => {
      const got = shownP('ᾠδὴ');
      expect(got).toContain(nfc('ᾠδή N-NSF'));
      expect(got.filter((x) => x.startsWith(nfc('ᾠδός')))).toEqual([]);
    });

    it('leaves out Morpheus’s own ᾠδός too (Ps 136:3), where it lists the contraction beside ᾠδή', () => {
      const pending = { ref: 'x', candidates: parse(nfc('ᾠδὴ'), parser) as WordCandidate[], notes: ['not in the New Testament: for the parser'] };
      const got = completeReadings([pending], () => nfc('ᾠδὴ'), new Map([[nfc('ᾠδή'), { analyses: [{ lemma: nfc('ᾠδός'), code: 'N-NSM' }, { lemma: nfc('ἀοιδή'), code: 'N-NSF' }], unmapped: 0 }]]), parser)[0];
      expect(got.candidates.map((c) => `${c.lemma} ${c.morph}`)).not.toContain(nfc('ᾠδός N-NSM'));
      expect(got.candidates.map((c) => `${c.lemma} ${c.morph}`)).toContain(nfc('ἀοιδή N-NSF'));
    });

    it('limits a lemma with no part of speech to the parts of speech its shape allows: κατώτατος is an adjective, so no N-, D-, K-, S- parsing', () => {
      const got = shownP('κατώτατον');
      expect(got.length).toBeGreaterThan(0);
      expect(got.every((x) => x.startsWith(nfc('κατώτατος A-')))).toBe(true);
    });

    it('offers an adjective in -ός no adverb, indeclinable, comparative or superlative parsing from its own form: αἰνετός (Ps 47:2)', () => {
      const got = shownP('αἰνετός');
      expect(got).toContain(nfc('αἰνετός A-NSM'));
      expect(got.filter((x) => /ADV|-C$|-S$|NUI/.test(x))).toEqual([]);
      // an adverb in -ως is one
      expect(shownP('αἰνετῶς')).toContain(nfc('αἰνετός ADV'));
    });
  });

  describe('completeReadings: the paradigm readings the model stories had to guess (mw-u2w5klk.379)', () => {
    const cand = (lemma: string, morph: string, extra: Partial<WordCandidate> = {}): WordCandidate => ({ lemma: nfc(lemma), morph, support: 1, share: 1, via: ['a rule'], ...extra });
    const row = (n: number, lemma: string, pos: string): string => `G${9100 + n}\tG${9100 + n} =\tG${9100 + n}\t${lemma}\tx\tG:${pos}\tgloss`;
    const lexicon = readTbesg(
      [
        ['ἐξαίρω', 'V'], ['αἴρω', 'V'], ['ἐπαίρω', 'V'], ['ἀπαίρω', 'V'], ['κλαίω', 'V'], ['καίω', 'V'], ['κατακαίω', 'V'], ['ζάω', 'V'], ['πεινάω', 'V'], ['ἀπωθέω', 'V'],
        ['ἀνταποδίδωμι', 'V'], ['ἀποδίδωμι', 'V'], ['ἐπιβλέπω', 'V'], ['κατοικέω', 'V'], ['πονηρός', 'A'], ['ἀνέχω', 'V'], ['ἀκάθαρτος', 'A'], ['καλέω', 'V'],
      ]
        .map(([l, p], i) => row(i, l, p))
        .join('\n'),
    );
    const parser = { lexicon, ntPos: new Map<string, Set<string>>() };
    const cacheOf = (forms: Record<string, Array<{ lemma: string; code: string }>>) => new Map(Object.entries(forms).map(([f, analyses]) => [nfc(f), { analyses, unmapped: 0 }]));
    const listed = (form: string, candidates: WordCandidate[], morpheus?: ReturnType<typeof cacheOf>): string[] => {
      const word = { ref: 'x', candidates, notes: ['not in the New Testament: for the parser'] };
      return completeReadings([word], () => nfc(form), morpheus, parser)[0].candidates.map((c) => `${c.lemma} ${c.morph}`);
    };

    it('offers the perfect passive of a verb in -αίρω: ἐξῆρται (Joe 1:9) is ἐξαίρω V-RPI-3S, not only ἐξαρτάω V-IAI-3S', () => {
      const got = listed('ἐξῆρται', [cand('ἐξαρτάω', 'V-IAI-3S', { support: 33 })]);
      expect(got).toContain(nfc('ἐξαίρω V-RPI-3S'));
      expect(got).toContain(nfc('ἐξαίρω V-RMI-3S'));
      expect(got[0]).toBe(nfc('ἐξαρτάω V-IAI-3S'));
    });

    it('does the same for the plain verb and a compound whose prefix gives up its vowel: ἦρται, ἀπῆρται, ἐπῆρμαι', () => {
      expect(listed('ἦρται', [cand('ἄρω', 'V-IAI-3S')])).toContain(nfc('αἴρω V-RPI-3S'));
      expect(listed('ἀπῆρται', [cand('ἀπάρω', 'V-IAI-3S')])).toContain(nfc('ἀπαίρω V-RPI-3S'));
      expect(listed('ἐπῆρμαι', [cand('ἐπάρω', 'V-IAI-1S')])).toContain(nfc('ἐπαίρω V-RPI-1S'));
    });

    it('offers no -αίρω verb for a form that is not its perfect: ἐξῆρται keeps no ἀπαίρω', () => {
      expect(listed('ἐξῆρται', [cand('ἐξαρτάω', 'V-IAI-3S')]).some((x) => x.startsWith(nfc('ἀπαίρω')))).toBe(false);
    });

    it('offers the aorist of a verb in -αίω: ἔκλαυσαν (Joe 1:18) is κλαίω V-AAI-3P, not only κλάω', () => {
      const got = listed('ἔκλαυσαν', [cand('κλάω', 'V-AAI-3P', { support: 3 }), cand('κλάω', 'V-IAI-3P')]);
      expect(got).toContain(nfc('κλαίω V-AAI-3P'));
      expect(got.some((x) => x.startsWith(nfc('κλαίω V-IAI')))).toBe(false);
    });

    it('offers the aorist of καίω and a compound of it: ἔκαυσα, κατέκαυσαν', () => {
      expect(listed('ἔκαυσα', [cand('κάω', 'V-AAI-1S')])).toContain(nfc('καίω V-AAI-1S'));
      expect(listed('κατέκαυσαν', [cand('κατακάω', 'V-AAI-3P')])).toContain(nfc('κατακαίω V-AAI-3P'));
    });

    it('offers the indicative beside the imperative of the present: ἀνταποδίδοτε (Joe 3:4) is V-PAI-2P as well as V-PAM-2P', () => {
      expect(listed('ἀνταποδίδοτέ', [cand('ἀνταποδίδωμι', 'V-PAM-2P')])).toContain(nfc('ἀνταποδίδωμι V-PAI-2P'));
      expect(listed('ἀνταποδίδοτε', [cand('ἀνταποδίδωμι', 'V-PAI-2P')])).toContain(nfc('ἀνταποδίδωμι V-PAM-2P'));
    });

    it('offers the future middle of a verb in -δίδωμι that came as a present passive: ἀποδώσομαι (Joe 3:8)', () => {
      expect(listed('ἀποδώσομαι', [cand('ἀποδίδωμι', 'V-PPI-1S')])).toContain(nfc('ἀποδίδωμι V-FMI-1S'));
      expect(listed('ἀποδώσεται', [cand('ἀποδίδωμι', 'V-PPI-3S')])).toContain(nfc('ἀποδίδωμι V-FMI-3S'));
    });

    it('offers the future middle of an ordinary verb that came as a present passive: ἐπιβλέψομαι (Amo 5:22)', () => {
      expect(listed('ἐπιβλέψομαι', [cand('ἐπιβλέπω', 'V-PPI-1S', { support: 2 })])).toContain(nfc('ἐπιβλέπω V-FMI-1S'));
    });

    it('does not make a future of a present passive: ἐπιβλέπομαι stays as it is', () => {
      expect(listed('ἐπιβλέπομαι', [cand('ἐπιβλέπω', 'V-PPI-1S')]).some((x) => x.includes('V-FMI'))).toBe(false);
    });

    it('offers the first person singular beside the third plural of a second aorist and an imperfect: ἀνέσχον (Amo 4:7)', () => {
      expect(listed('ἀνέσχον', [cand('ἀνέχω', 'V-2AAI-3P', { support: 2 })])).toContain(nfc('ἀνέχω V-2AAI-1S'));
      expect(listed('ἐκάλουν', [cand('καλέω', 'V-IAI-3P')])).toContain(nfc('καλέω V-IAI-1S'));
    });

    it('offers the feminine genitive plural of an adjective: πονηρῶν (Jon 3:10) is A-GPF beside A-GPM and A-GPN', () => {
      expect(listed('πονηρῶν', [cand('πονηρός', 'A-GPN', { support: 4 }), cand('πονηρός', 'A-GPM', { support: 2 })])).toContain(nfc('πονηρός A-GPF'));
    });

    it('offers no feminine genitive plural of a participle: its own is -ουσῶν', () => {
      expect(listed('κατοικούντων', [cand('κατοικέω', 'V-PAP-GPM')]).some((x) => x.includes('GPF'))).toBe(false);
    });

    it('offers the third plural of the present beside a dative plural participle: κατοικοῦσιν (Jon 4:11) is V-PAI-3P', () => {
      expect(listed('κατοικοῦσιν', [cand('κατοικέω', 'V-PAP-DPM', { support: 6 }), cand('κατοικέω', 'V-PAP-DPN', { support: 0 })])).toContain(nfc('κατοικέω V-PAI-3P'));
    });

    it('offers the infinitive of a verb in -άω that came as junk nouns: ζῇν (Jon 4:3) is ζάω V-PAN, and the invented noun ζῆ is left out', () => {
      const got = listed('ζῇν', [cand('ζῆ', 'N-ASF', { support: 388, via: ['rule: a'] }), cand('ζῆ', 'N-ASM', { support: 1, via: ['rule: a'] })]);
      expect(got).toContain(nfc('ζάω V-PAN'));
      expect(got.some((x) => x.startsWith(nfc('ζῆ N')))).toBe(false);
      expect(listed('πεινῆν', [cand('πεινῆ', 'N-ASF')])).toContain(nfc('πεινάω V-PAN'));
    });

    it('offers the perfect passive of ἀπωθέω, which has no regular stem: ἀπῶσμαι (Amo 5:21, Jon 2:5) is V-RPI-1S, not only the noun ἀπωσμός', () => {
      const got = listed('Ἀπῶσμαι', [cand('ἀπωσμός', 'A-NPF', { support: 19 }), cand('ἀπωσμός', 'A-VPF', { support: 0 })]);
      expect(got).toContain(nfc('ἀπωθέω V-RPI-1S'));
      expect(got).toContain(nfc('ἀπωθέω V-RMI-1S'));
    });

    it('still lists Morpheus’s readings of φύγῃ (Amo 5:19) and ἀκαθάρτῳ (Amo 7:17) beside the rules’', () => {
      const cache = cacheOf({ φύγῃ: [{ lemma: 'φεύγω', code: 'V-2AAS-3S' }], ἀκαθάρτῳ: [{ lemma: 'ἀκάθαρτος', code: 'A-DSF' }] });
      expect(listed('φύγῃ', [cand('φυγή', 'N-DSF', { support: 219 })], cache)).toContain(nfc('φεύγω V-2AAS-3S'));
      expect(listed('ἀκαθάρτῳ', [cand('ἀκάθαρτος', 'A-DSN', { support: 5 })], cache)).toContain(nfc('ἀκάθαρτος A-DSF'));
    });

    it('marks every added reading beside the candidates, so no word is settled or unsettled by it, and leaves the first candidates in place', () => {
      const first = cand('ἐξαρτάω', 'V-IAI-3S', { support: 33 });
      const got = completeReadings([{ ref: 'x', candidates: [first], notes: [] }], () => nfc('ἐξῆρται'), undefined, parser)[0];
      expect(got.candidates[0]).toBe(first);
      expect(got.candidates.slice(1).every((c) => c.beside === true)).toBe(true);
    });

    it('adds nothing without a lexicon to check the verb against', () => {
      const word = { ref: 'x', candidates: [cand('ἐξαρτάω', 'V-IAI-3S')], notes: [] };
      expect(completeReadings([word], () => nfc('ἐξῆρται'))[0].candidates).toHaveLength(1);
    });
  });

  describe('completeReadings: the paradigm gaps the Amos and Proverbs batches met (mw-u2w5klk.414)', () => {
    const cand = (lemma: string, morph: string, extra: Partial<WordCandidate> = {}): WordCandidate => ({ lemma: nfc(lemma), morph, support: 1, share: 1, via: ['a rule'], ...extra });
    const row = (n: number, lemma: string, pos: string, description = ''): string => `G${9300 + n}\tG${9300 + n} =\tG${9300 + n}\t${lemma}\tx\tG:${pos}\tgloss\t${description}`;
    const lexicon = readTbesg(
      [
        ['ἀποστρέφω', 'V'], ['διαρπάζω', 'V'], ['λύω', 'V'], ['ποιέω', 'V'], ['κρύπτω', 'V'], ['ἀποστέλλω', 'V'], ['ἐπανήκω', 'V'], ['ἥκω', 'V'], ['ἐκλείπω', 'V'], ['ἐγκλοιόω', 'V'], ['φεύγω', 'V'], ['ἐπιγινώσκω', 'V'], ['ἐσθίω', 'V'], ['ἀφίημι', 'V'], ['προΐημι', 'V'], ['συναριθμέω', 'V'], ['ἀνίστημι', 'V'], ['τελέω', 'V'],
        ['σάρξ', 'N-F'], ['τετράπους', 'N-M'], ['ποιμήν', 'N-M'], ['σῶμα', 'N-N'], ['ἀνελεήμων', 'A', '<b>ἀνελεήμων</b>, -ον'], ['βασιλεύς', 'N-M'],
      ]
        .map(([l, p, d], i) => row(i, l, p, d))
        .join('\n'),
    );
    const parser = { lexicon, ntPos: new Map<string, Set<string>>() };
    const listed = (form: string, candidates: WordCandidate[]): string[] => {
      const word = { ref: 'x', candidates, notes: candidates.length ? ['not in the New Testament: for the parser'] : [NOTE_NO_CANDIDATE] };
      return completeReadings([word], () => nfc(form), undefined, parser)[0].candidates.map((c) => `${c.lemma} ${c.morph}`);
    };

    it('reads the second future passive of a verb with no candidate: ἀποστραφήσομαι (Amo.1:3#14) and διαρπαγήσονται (Amo.3:11#21)', () => {
      const got = listed('ἀποστραφήσομαι', []);
      expect(got).toContain(nfc('ἀποστρέφω V-FPI-1S'));
      expect(got).toContain(nfc('ἀποστρέφω V-2FPI-1S'));
      const plural = listed('διαρπαγήσονται', []);
      expect(plural).toContain(nfc('διαρπάζω V-FPI-3P'));
      expect(plural).toContain(nfc('διαρπάζω V-2FPI-3P'));
      expect(listed('ἀποσταλήσεται', [])).toContain(nfc('ἀποστέλλω V-2FPI-3S'));
    });

    it('reads the first future passive: λυθήσομαι, ποιηθήσεται, κρυφθήσονται; and not -θησ- as a second future', () => {
      expect(listed('λυθήσομαι', [])).toContain(nfc('λύω V-FPI-1S'));
      expect(listed('ποιηθήσεται', [])).toContain(nfc('ποιέω V-FPI-3S'));
      expect(listed('κρυφθήσονται', [])).toContain(nfc('κρύπτω V-FPI-3P'));
      expect(listed('κρυβήσομαι', [])).toContain(nfc('κρύπτω V-2FPI-1S'));
      expect(listed('λυθήσομαι', []).some((x) => x.includes('V-2FPI'))).toBe(false);
    });

    it('offers no future passive for a form that is not one: ἐπιβλέπομαι, λύσομαι, ποιήσει', () => {
      expect(listed('λύσομαι', []).some((x) => x.includes('FPI'))).toBe(false);
      expect(listed('ποιήσει', []).some((x) => x.includes('FPI'))).toBe(false);
    });

    it('reads the future passive of a verb whose present is irregular (mw-u2w5klk.470): ἐπιγνωσθήσεται (Gen.41:31#3) of ἐπιγινώσκω, βρωθήσεται of ἐσθίω', () => {
      expect(listed('ἐπιγνωσθήσεται', [])).toContain(nfc('ἐπιγινώσκω V-FPI-3S'));
      expect(listed('βρωθήσεται', [])).toContain(nfc('ἐσθίω V-FPI-3S'));
      expect(listed('τελεσθήσεται', [])).toContain(nfc('τελέω V-FPI-3S'));
    });

    it('reads the middle future of a vowel verb and of a verb in -ημι: συναριθμήσεται, προήσεται, ἀναστήσεται', () => {
      expect(listed('συναριθμήσεται', [])).toContain(nfc('συναριθμέω V-FMI-3S'));
      expect(listed('προήσεται', [])).toContain(nfc('προΐημι V-FMI-3S'));
      expect(listed('ἀφήσονται', [])).toContain(nfc('ἀφίημι V-FMI-3P'));
      expect(listed('ἀναστήσεται', [])).toContain(nfc('ἀνίστημι V-FMI-3S'));
    });

    it('reads the future of a verb in -ήκω with no candidate: ἐπανήξει (Pro.7:20#10) is V-FAI-3S and V-FMI-2S', () => {
      const got = listed('ἐπανήξει', []);
      expect(got).toContain(nfc('ἐπανήκω V-FAI-3S'));
      expect(got).toContain(nfc('ἐπανήκω V-FMI-2S'));
      expect(listed('ἥξω', [])).toContain(nfc('ἥκω V-FAI-1S'));
      expect(listed('ἥξουσιν', [])).toContain(nfc('ἥκω V-FAI-3P'));
    });

    it('reads the dative plural of a third declension noun in -ξ: σαρξί (Pro.3:22#16) is σάρξ N-DPF beside the readings it had', () => {
      const got = listed('σαρξί', [cand('σάρξ', 'N-NPF', { support: 42 }), cand('σάρξ', 'N-DSF', { support: 3 })]);
      expect(got).toContain(nfc('σάρξ N-DPF'));
      expect(got.slice(0, 2)).toEqual([nfc('σάρξ N-NPF'), nfc('σάρξ N-DSF')]);
    });

    it('reads the dative plural in -σιν of the third declension: ἀνελεήμοσιν (Pro.5:9#10) is ἀνελεήμων A-DPM, ποιμέσιν ποιμήν N-DPM, σώμασιν σῶμα N-DPN, βασιλεῦσιν βασιλεύς N-DPM', () => {
      const adjective = listed('ἀνελεήμοσιν', []);
      expect(adjective).toContain(nfc('ἀνελεήμων A-DPM'));
      expect(adjective).toContain(nfc('ἀνελεήμων A-DPF'));
      expect(adjective).toContain(nfc('ἀνελεήμων A-DPN'));
      expect(listed('ποιμέσιν', [])).toContain(nfc('ποιμήν N-DPM'));
      expect(listed('σώμασιν', [])).toContain(nfc('σῶμα N-DPN'));
      expect(listed('τετράποσιν', [])).toContain(nfc('τετράπους N-DPM'));
      expect(listed('βασιλεῦσιν', [])).toContain(nfc('βασιλεύς N-DPM'));
    });

    it('does not make a dative plural of a form that has none: σάρξ itself, ἀνελεήμων', () => {
      expect(listed('σάρξ', [cand('σάρξ', 'N-NSF')]).some((x) => x.includes('DP'))).toBe(false);
      expect(listed('ἀνελεήμων', [cand('ἀνελεήμων', 'A-NSM')]).some((x) => x.includes('DP'))).toBe(false);
    });

    it('reads the second aorist imperative of a verb whose stem the rules do not guess: ἐκλιπέτωσάν (Pro.3:3#5) is ἐκλείπω V-2AAM-3P', () => {
      const got = listed('ἐκλιπέτωσάν', [cand('ἐκλείπω', 'V-PAM-3P', { support: 4 })]);
      expect(got).toContain(nfc('ἐκλείπω V-2AAM-3P'));
      expect(got[0]).toBe(nfc('ἐκλείπω V-PAM-3P'));
      expect(listed('φύγετε', [])).toContain(nfc('φεύγω V-2AAM-2P'));
      expect(listed('ἐκλιπέτω', [])).toContain(nfc('ἐκλείπω V-2AAM-3S'));
      expect(listed('φυγοῦ', [])).toContain(nfc('φεύγω V-2AMM-2S'));
    });

    it('offers no second aorist imperative to a present imperative: λύετε, ἐκλειπέτωσαν', () => {
      expect(listed('λύετε', [cand('λύω', 'V-PAM-2P')]).some((x) => x.includes('2AAM'))).toBe(false);
      expect(listed('ἐκλειπέτωσαν', [cand('ἐκλείπω', 'V-PAM-3P')]).some((x) => x.includes('2AAM'))).toBe(false);
    });

    it('reads the aorist middle imperative beside the aorist infinitive that is spelled alike: ἐνκλοίωσαι (Pro.6:21#10) is ἐγκλοιόω V-AMM-2S', () => {
      const got = listed('ἐγκλοίωσαι', [cand('ἐγκλοιόω', 'V-AAN', { support: 14 }), cand('ἐγκλοιόω', 'V-AAO-3S')]);
      expect(got).toContain(nfc('ἐγκλοιόω V-AMM-2S'));
      expect(listed('λῦσαι', [cand('λύω', 'V-AMM-2S')])).toContain(nfc('λύω V-AAN'));
      // a present infinitive, or an aorist infinitive that is not in -αι, has no such twin
      expect(listed('λύειν', [cand('λύω', 'V-PAN')]).some((x) => x.includes('AMM'))).toBe(false);
    });

    it('marks every added reading beside the candidates', () => {
      const first = cand('σάρξ', 'N-NPF', { support: 42 });
      const got = completeReadings([{ ref: 'x', candidates: [first], notes: [] }], () => nfc('σαρξί'), undefined, parser)[0];
      expect(got.candidates[0]).toBe(first);
      expect(got.candidates.length).toBeGreaterThan(1);
      expect(got.candidates.slice(1).every((c) => c.beside === true)).toBe(true);
    });
  });

  describe('completeReadings: the junk and the missing readings of the Judges 5 listing (mw-u2w5klk.450)', () => {
    const rule = (stem: string, n: number): string[] => [`rule: ${stem}- as ${stem}- (${n} lemmas)`];
    const cand = (lemma: string, morph: string, support: number, via: string[], extra: Partial<WordCandidate> = {}): WordCandidate => ({ lemma: nfc(lemma), morph, support, share: 0.01, via, ...extra });
    const row = (n: number, lemma: string, pos: string): string => `G${9400 + n}\tG${9400 + n} =\tG${9400 + n}\t${lemma}\tx\tG:${pos}\tgloss\t`;
    const lexicon = readTbesg([['πορεύομαι', 'V'], ['λύω', 'V'], ['σεαυτοῦ', 'F']].map(([l, p], i) => row(i, l, p)).join('\n'));
    const parser = { lexicon, ntPos: new Map<string, Set<string>>() };
    const complete = (form: string, candidates: WordCandidate[]) => completeReadings([{ ref: 'x', candidates, notes: ['not in the New Testament: for the parser'] }], () => nfc(form), undefined, parser)[0];
    const shown = (form: string, candidates: WordCandidate[]): string[] =>
      complete(form, candidates)
        .candidates.filter((c) => !c.hidden)
        .map((c) => `${c.lemma} ${c.morph}`);

    it('gives σεαυτῇ (Jdg.17:2#13) its own person: the rules read it from ἑαυτοῦ as F-3DSF, and σεαυτοῦ is the second person, F-2DSF', () => {
      const word = complete('σεαυτῇ', [cand('σεαυτοῦ', 'F-3DSF', 1, ['rule: σεαυτ-η as σεαυτ-ου (1 lemma)'])]);
      expect(shown('σεαυτῇ', [cand('σεαυτοῦ', 'F-3DSF', 1, ['rule: σεαυτ-η as σεαυτ-ου (1 lemma)'])])).toEqual([nfc('σεαυτοῦ F-2DSF')]);
      // the third person stays a candidate (a shipped row, Num.5:19#24, names it), only not listed; the second person is beside, so no word is settled by it
      const third = word.candidates.find((c) => c.morph === 'F-3DSF');
      expect(third?.hidden).toBe(true);
      expect(word.candidates.find((c) => c.morph === 'F-2DSF')?.beside).toBe(true);
    });

    it('leaves a reflexive its person where it already has it, and ἑαυτοῦ its third person (and its plural persons)', () => {
      expect(shown('σεαυτοῦ', [cand('σεαυτοῦ', 'F-2GSM', 4, ['a rule'])])).toEqual([nfc('σεαυτοῦ F-2GSM')]);
      expect(shown('ἑαυτῇ', [cand('ἑαυτοῦ', 'F-3DSF', 9, ['a rule'])])).toEqual([nfc('ἑαυτοῦ F-3DSF')]);
      expect(shown('ἑαυτῶν', [cand('ἑαυτοῦ', 'F-1GPM', 3, ['a rule']), cand('ἑαυτοῦ', 'F-2GPM', 2, ['a rule'])])).toEqual([nfc('ἑαυτοῦ F-1GPM'), nfc('ἑαυτοῦ F-2GPM')]);
    });

    it('reads the perfect participle of a deponent as TAGNT writes it: πεπορευμένοι (Jdg.18:14#7) is V-RNP and V-RPP, not V-RMP, with no Morpheus', () => {
      const got = shown('πεπορευμένοι', []);
      expect(got).toContain(nfc('πορεύομαι V-RNP-NPM'));
      expect(got).toContain(nfc('πορεύομαι V-RPP-NPM'));
      expect(got).toContain(nfc('πορεύομαι V-RNP-VPM'));
      expect(got.some((x) => x.includes('V-RMP'))).toBe(false);
      // a verb that is not a deponent keeps its passive and its middle
      expect(shown('λελυμένοι', [])).toContain(nfc('λύω V-RMP-NPM'));
      expect(shown('λελυμένοι', []).some((x) => x.includes('V-RNP'))).toBe(false);
    });

    it('keeps the middle and the passive of the perfect participle of a verb that is no deponent: λελυμένα', () => {
      const lexicon2 = readTbesg(row(0, 'λύω', 'V'));
      const out = completeReadings([{ ref: 'x', candidates: [], notes: [NOTE_NO_CANDIDATE] }], () => nfc('λελυμένα'), undefined, { lexicon: lexicon2, ntPos: new Map() })[0];
      const got = out.candidates.map((c) => `${c.lemma} ${c.morph}`);
      expect(got).toContain(nfc('λύω V-RPP-NPN'));
      expect(got).toContain(nfc('λύω V-RMP-NPN'));
      expect(got.some((x) => x.includes('V-RNP'))).toBe(false);
    });

    /** the rules' readings of a form that is its own lemma and has no ending (the whole form is the stem): every part of speech and case a lemma of the New Testament shows with none */
    const own = (lemma: string, stem: string, morphs: Array<[string, number]>): WordCandidate[] => morphs.map(([morph, n]) => cand(lemma, morph, n, rule(stem, n)));

    it('lists at most six readings for στρέμμα (Jdg.16:9#24), whose rules gave 40 for a form with no ending, and keeps N-ASN', () => {
      const junk = own('στρέμμα', 'στρεμμα', [
        ['N-NSM', 429], ['N-NSF', 389], ['A-NSM', 239], ['N-ASN', 233], ['N-DSF', 219], ['N-NSN', 165], ['N-GSM', 79], ['N-ASM', 43], ['A-NSF', 40], ['N-VSM', 20], ['N-VSF', 17], ['N-ASF', 15],
        ['N-GSF', 13], ['N-DSM', 11], ['N-APN', 8], ['A-VSM', 6], ['A-ASN-C', 5], ['N-VSN', 5], ['A-NPM', 4], ['N-GSN', 4], ['A-NSM-S', 3], ['N-NPN', 3],
      ]);
      const got = shown('στρέμμα', junk);
      expect(got.length).toBeLessThanOrEqual(6);
      expect(got).toContain(nfc('στρέμμα N-ASN'));
      expect(got).toContain(nfc('στρέμμα N-NSN'));
      // a masculine nominative has a sigma, a nu or a rho: not an -α
      expect(got).not.toContain(nfc('στρέμμα N-NSM'));
      // not dropped: a choice that names a trimmed reading still finds it
      expect(complete('στρέμμα', junk).candidates.filter((c) => !c.beside)).toHaveLength(junk.length);
      expect(complete('στρέμμα', junk).candidates.some((c) => c.morph === 'N-NSM' && c.hidden)).toBe(true);
    });

    it('lists at most six readings for ἀπάνωθεν (Jdg.16:20#31) and keeps the adverb', () => {
      const junk = own('ἀπάνωθεν', 'απανωθεν', [['A-NSM', 239], ['ADV', 190], ['A-NSF', 40], ['ADV-C', 9], ['A-VSM', 6], ['A-ASN-C', 5], ['A-NPM', 4], ['A-NSM-S', 3], ['A-ASM', 2], ['A-ASN', 2], ['A-NPF', 2], ['A-NSM-C', 2], ['A-APN', 1], ['A-GSN', 1], ['A-NSN', 1], ['A-VSF', 1]]);
      const got = shown('ἀπάνωθεν', junk);
      expect(got.length).toBeLessThanOrEqual(6);
      expect(got).toContain(nfc('ἀπάνωθεν ADV'));
    });

    it('lists at most six readings for ἑπτακόσιοι (Jdg.16:27#22) and keeps the plural nominative the choices took, A-NPM', () => {
      const junk = own('ἑπτακόσιοι', 'επτακοσιοι', [['A-NSM', 239], ['ADV', 190], ['A-NSF', 40], ['ADV-C', 9], ['A-VSM', 6], ['A-ASN-C', 5], ['A-NPM', 4], ['A-NSM-S', 3], ['A-ASM', 2], ['A-ASN', 2], ['A-NPF', 2], ['A-NSM-C', 2], ['A-APN', 1], ['A-GSN', 1], ['A-NSN', 1], ['A-VSF', 1]]);
      const got = shown('ἑπτακόσιοι', junk);
      expect(got.length).toBeLessThanOrEqual(6);
      expect(got).toContain(nfc('ἑπτακόσιοι A-NPM'));
    });

    it('does not trim a loan word TBESG heads as a name: οἰφί (1Sa.25:18#18) does not decline, so its genitive and its plural are its form', () => {
      const names = readTbesg('G9500\tG9500 =\tG9500\tοἰφί\tx\tN:N\tephah\t');
      const junk = own('οἰφί', 'οιφι', [['N-NSM', 429], ['N-NSF', 389], ['N-ASN', 233], ['N-DSF', 219], ['N-NSN', 165], ['N-GSM', 79], ['N-ASM', 43], ['N-GSN', 4], ['N-APN', 8], ['N-GPM', 1], ['N-DSN', 2]]);
      const word = { ref: 'x', candidates: junk, notes: ['not in the New Testament: for the parser'] };
      const got = completeReadings([word], () => nfc('οἰφί'), undefined, { lexicon: names, ntPos: new Map() })[0].candidates;
      expect(got.filter((c) => c.hidden)).toEqual([]);
    });

    it('does not trim what is a lemma with an ending of its own, a name, or a listing of six or fewer', () => {
      const own6 = [cand('πορεύομαι', 'V-AOM-2S', 3, ['rule: πορευ-θητι as πορευ-ομαι (3 lemmas)']), cand('ἀγάπη', 'N-NSF', 389, rule('αγαπη', 389)), cand('ἀγάπη', 'N-VSF', 17, rule('αγαπη', 17))];
      expect(shown('ἀγάπη', own6)).toHaveLength(3);
      const names = ['N', 'G', 'D', 'A', 'V'].map((k) => cand('Ἐφραίμ', `N-${k}SM`, 0, ['a name'], { source: 'name' }));
      expect(shown('Ἐφραίμ', names)).toHaveLength(5);
    });
  });

  describe('completeReadings: the verbs II of the Septuagint listing: irregular future passives, the -αι aorist infinitive and the Aeolic optative (mw-u2w5klk.498)', () => {
    const row = (n: number, lemma: string, pos: string): string => `G${9500 + n}\tG${9500 + n} =\tG${9500 + n}\t${lemma}\tx\tG:${pos}\tgloss\t`;
    const lexicon = readTbesg(
      [
        'λύω', 'λαμβάνω', 'ἀναλαμβάνω', 'ὁράω', 'ὑπεροράω', 'ἐπιτίθημι', 'προστίθημι', 'ἐκχέω', 'συγχέω', 'ἀποστέλλω', 'ἐκφέρω', 'ἀποφέρω', 'ἀναφέρω', 'ἐπισκέπτομαι', 'ἀπορρίπτω', 'διαρρήγνυμι',
        'ἐξίστημι', 'ὑφίστημι', 'ἀποκαθίστημι', 'ἐπιβαίνω', 'κτάομαι', 'ἐξηγέομαι', 'ἐξιλάσκομαι', 'πορεύομαι', 'περιπατέω', 'σφάλλω', 'θηρεύω', 'ὄλλυμι', 'ἀπωθέω', 'ἔρχομαι', 'γινώσκω', 'σβέννυμι',
        'ἐμπίμπλημι', 'ἀναμιμνήσκω', 'ἐπιστηρίζω', 'συμπλέκω', 'ἐκβάλλω', 'διδάσκω', 'θάπτω', 'ἀποσβέννυμι', 'τήκω',
      ]
        .map((lemma, i) => row(i, lemma, 'V'))
        .join('\n'),
    );
    const parser = { lexicon, ntPos: new Map<string, Set<string>>() };
    const listed = (form: string): string[] => {
      const word = { ref: 'x', candidates: [], notes: [NOTE_NO_CANDIDATE] };
      return completeReadings([word], () => nfc(form), undefined, parser)[0].candidates.map((c) => `${c.lemma} ${c.morph}`);
    };

    it('reads the future passive of a verb whose present has another stem (mw-u2w5klk.496): ὀφθήσεται, ληφθήσεται, ἐπιτεθήσεται, ἐκχυθήσεται, ἀναληφθήσεται', () => {
      expect(listed('ὀφθήσεται')).toContain(nfc('ὁράω V-FPI-3S'));
      expect(listed('ὑπεροφθήσεται')).toContain(nfc('ὑπεροράω V-FPI-3S'));
      expect(listed('ληφθήσεται')).toContain(nfc('λαμβάνω V-FPI-3S'));
      expect(listed('ἀναληφθήσεται')).toContain(nfc('ἀναλαμβάνω V-FPI-3S'));
      expect(listed('ἐπιτεθήσεται')).toContain(nfc('ἐπιτίθημι V-FPI-3S'));
      expect(listed('ἐκχυθήσεται')).toContain(nfc('ἐκχέω V-FPI-3S'));
      expect(listed('συγχυθήσονται')).toContain(nfc('συγχέω V-FPI-3P'));
      expect(listed('ἀποσταλήσεται')).toContain(nfc('ἀποστέλλω V-2FPI-3S'));
    });

    it('reads a verb TBESG gives no part of speech: ὑπεροφθήσεται (Eze.7:19#12) is ὑπεροράω and ἀπορρυήσεται (Psa.1:3#26) is ἀπορρέω (mw-u2w5klk.526)', () => {
      const blank = (n: number, lemma: string): string => `G${9600 + n}\tG${9600 + n} =\tG${9600 + n}\t${lemma}\tx\t\tto do something\t`;
      const honest = readTbesg(['ὁράω', 'ὑπεροράω', 'ῥέω', 'ἀπορρέω', 'ἐξωτέρω', 'μακροτέρω', 'παρέξω'].map((lemma, i) => (i === 0 || i === 2 ? row(i, lemma, 'V') : blank(i, lemma))).join('\n'));
      const read = (form: string): string[] => {
        const word = { ref: 'x', candidates: [], notes: [NOTE_NO_CANDIDATE] };
        return completeReadings([word], () => nfc(form), undefined, { lexicon: honest, ntPos: new Map<string, Set<string>>() })[0].candidates.map((c) => `${c.lemma} ${c.morph}`);
      };
      expect(read('ὑπεροφθήσεται')).toContain(nfc('ὑπεροράω V-FPI-3S'));
      expect(read('ἀπορρυήσεται')).toContain(nfc('ἀπορρέω V-2FPI-3S'));
      // a comparative adverb in -ω is not a verb
      expect(read('ἐξωτερθήσεται').some((r) => r.startsWith(nfc('ἐξωτέρω')))).toBe(false);
      // nor is παρέξω ("outside"), which ends in -ω as a verb does and has no part of speech to say otherwise (mw-u2w5klk.588)
      expect(read('παρεξῆσαι').some((r) => r.startsWith(nfc('παρέξω')))).toBe(false);
      expect(read('παρεξήσειεν').some((r) => r.startsWith(nfc('παρέξω')))).toBe(false);
    });

    it('reads the future passive of a compound with its prefix joined: ἐξενεχθήσεσθε, ἀπενεχθήσονται, ἀνενεχθήσεται, ἀποσβεσθήσεται, ἐνπλησθήσονται, ἐκβληθήσεται, ἐνπλακήσονται', () => {
      expect(listed('ἐξενεχθήσεσθε')).toContain(nfc('ἐκφέρω V-FPI-2P'));
      expect(listed('ἀπενεχθήσονται')).toContain(nfc('ἀποφέρω V-FPI-3P'));
      expect(listed('ἀνενεχθήσεται')).toContain(nfc('ἀναφέρω V-FPI-3S'));
      expect(listed('ἀποσβεσθήσεται')).toContain(nfc('ἀποσβέννυμι V-FPI-3S'));
      expect(listed('ἐνπλησθήσονται')).toContain(nfc('ἐμπίμπλημι V-FPI-3P'));
      expect(listed('ἐκβληθήσεται')).toContain(nfc('ἐκβάλλω V-FPI-3S'));
      expect(listed('συνπλακήσονται')).toContain(nfc('συμπλέκω V-2FPI-3P'));
    });

    it('reads the second future passive of a verb whose present has another stem: ἀποριφήσονται, διαρραγήσονται, ταφήσεται, τακήσεται', () => {
      expect(listed('ἀποριφήσονται')).toContain(nfc('ἀπορρίπτω V-2FPI-3P'));
      expect(listed('διαρραγήσονται')).toContain(nfc('διαρρήγνυμι V-2FPI-3P'));
      expect(listed('ταφήσεται')).toContain(nfc('θάπτω V-2FPI-3S'));
      expect(listed('τακήσεται')).toContain(nfc('τήκω V-2FPI-3S'));
    });

    it('reads the future passive of a deponent as the passive deponent too: ἐπισκεφθήσεται is ἐπισκέπτομαι V-FPI and V-FOI', () => {
      const got = listed('ἐπισκεφθήσεται');
      expect(got).toContain(nfc('ἐπισκέπτομαι V-FPI-3S'));
      expect(got).toContain(nfc('ἐπισκέπτομαι V-FOI-3S'));
    });

    it('reads the middle future of a verb in -ημι, -βαίνω and a contract deponent: ἐκστήσονται, ὑποστήσεται, προσθήσεσθε, ἐπιβήσονται, κτήσονται, ἐξηγήσονται', () => {
      expect(listed('ἐκστήσονται')).toContain(nfc('ἐξίστημι V-FMI-3P'));
      expect(listed('ὑποστήσεται')).toContain(nfc('ὑφίστημι V-FMI-3S'));
      expect(listed('ἀποκαταστήσονται')).toContain(nfc('ἀποκαθίστημι V-FMI-3P'));
      expect(listed('προσθήσεσθε')).toContain(nfc('προστίθημι V-FMI-2P'));
      expect(listed('ἐπιβήσονται')).toContain(nfc('ἐπιβαίνω V-FMI-3P'));
      expect(listed('κτήσονται')).toContain(nfc('κτάομαι V-FMI-3P'));
      expect(listed('ἐξηγήσονται')).toContain(nfc('ἐξηγέομαι V-FMI-3P'));
    });

    it('reads the first aorist infinitive with no candidate (mw-u2w5klk.472): ἐξίλασαι (Lev.9:7#22) is ἐξιλάσκομαι V-AAN and V-AMM-2S, περιπατῆσαι, σφάλαι', () => {
      const got = listed('ἐξίλασαι');
      expect(got).toContain(nfc('ἐξιλάσκομαι V-AAN'));
      expect(got).toContain(nfc('ἐξιλάσκομαι V-AMM-2S'));
      expect(listed('περιπατῆσαι')).toContain(nfc('περιπατέω V-AAN'));
      expect(listed('θηρεῦσαι')).toContain(nfc('θηρεύω V-AAN'));
      expect(listed('σφάλαι')).toContain(nfc('σφάλλω V-AAN'));
    });

    it('reads the perfect second person singular in -σαι: πεπόρευσαι is πορεύομαι V-RNI-2S', () => {
      expect(listed('πεπόρευσαι')).toContain(nfc('πορεύομαι V-RNI-2S'));
    });

    it('offers no aorist infinitive to a form that is none: ἐξιλάσκομαι, λύω', () => {
      expect(listed('ἐξιλάσκομαι').some((x) => x.includes('AAN'))).toBe(false);
      expect(listed('λύω').some((x) => x.includes('AAN'))).toBe(false);
    });

    it('reads the Aeolic optative -σαισαν (mw-u2w5klk.475): θηρεύσαισαν (Job.18:7#1), ὀλέσαισαν, περιπατήσαισαν are V-AAO-3P; ἀπώσειεν is ἀπωθέω V-AAO-3S', () => {
      expect(listed('θηρεύσαισαν')).toContain(nfc('θηρεύω V-AAO-3P'));
      expect(listed('ὀλέσαισαν')).toContain(nfc('ὄλλυμι V-AAO-3P'));
      expect(listed('περιπατήσαισαν')).toContain(nfc('περιπατέω V-AAO-3P'));
      expect(listed('ἀπώσειεν')).toContain(nfc('ἀπωθέω V-AAO-3S'));
    });

    it('reads the second aorist optative: ἴδοισαν (Job.21:20#1) is ὁράω V-2AAO-3P, ἔλθοισαν ἔρχομαι, γνοίη γινώσκω V-2AAO-3S, γνῴην V-2AAO-1S', () => {
      expect(listed('ἴδοισαν')).toContain(nfc('ὁράω V-2AAO-3P'));
      expect(listed('ἔλθοισαν')).toContain(nfc('ἔρχομαι V-2AAO-3P'));
      expect(listed('γνοίη')).toContain(nfc('γινώσκω V-2AAO-3S'));
      expect(listed('γνῴην')).toContain(nfc('γινώσκω V-2AAO-1S'));
    });
  });

  describe('completeReadings: the verbs III of the Septuagint listing: a stem in -η-, a verb in -μαι, a future perfect and a lengthened perfect (mw-u2w5klk.527)', () => {
    const row = (n: number, lemma: string, pos: string): string => `G${9700 + n}\tG${9700 + n} =\tG${9700 + n}\t${lemma}\tx\tG:${pos}\tgloss\t`;
    const lexicon = readTbesg(
      [
        'ἐγκάθημαι', 'καλέω', 'γαυριάω', 'αἰσθάνομαι', 'ἐξαμαρτάνω', 'ἐκβλαστάνω', 'οἰκτείρω', 'καταβόσκω', 'αἰτέω', 'ἐξαιρέω', 'κομίζω', 'διαμαρτύρομαι', 'ἀφορίζω', 'καταλείπω', 'λύω', 'ἐνδέω', 'πετάννυμι', 'οἴχομαι', 'λανθάνω', 'ἐπισκέπτομαι',
      ]
        .map((lemma, i) => row(i, lemma, 'V'))
        .join('\n'),
    );
    const parser = { lexicon, ntPos: new Map<string, Set<string>>() };
    const listed = (form: string): string[] => {
      const word = { ref: 'x', candidates: [], notes: [NOTE_NO_CANDIDATE] };
      return completeReadings([word], () => nfc(form), undefined, parser)[0].candidates.map((c) => `${c.lemma} ${c.morph}`);
    };

    it('reads the middle future of a verb in -μαι: ἐνκαθήσονται (Exo.23:33#3) is ἐγκάθημαι V-FMI-3P', () => {
      expect(listed('ἐνκαθήσονται')).toContain(nfc('ἐγκάθημαι V-FMI-3P'));
    });

    it('reads the future perfect of καλέω: κεκλήσεται (Lev.13:45#27, Hos.11:12#21) is καλέω, as the future passive', () => {
      expect(listed('κεκλήσεται')).toContain(nfc('καλέω V-FPI-3S'));
    });

    it('reads the future passive of a verb in -άω spelled -ωθ-, and of a nasal verb: γαυριωθήσεται (Num.23:24#9), αἰσθηθήσεσθε (Isa.33:11#4)', () => {
      expect(listed('γαυριωθήσεται')).toContain(nfc('γαυριάω V-FPI-3S'));
      expect(listed('αἰσθηθήσεσθε')).toContain(nfc('αἰσθάνομαι V-FPI-2P'));
    });

    it('reads the future of a verb in -έω with an ε before the η, a verb in -μι, -ομαι, and λανθάνω: ἐνδεηθήσεται, πετασθήσονται, οἰχήσεται, λήσεται, ἐπισκεπήσεται', () => {
      expect(listed('ἐνδεηθήσεται')).toContain(nfc('ἐνδέω V-FPI-3S'));
      expect(listed('πετασθήσονται')).toContain(nfc('πετάννυμι V-FPI-3P'));
      expect(listed('οἰχήσεται')).toContain(nfc('οἴχομαι V-FMI-3S'));
      expect(listed('λήσεται')).toContain(nfc('λανθάνω V-FMI-3S'));
      expect(listed('ἐπισκεπήσεται')).toContain(nfc('ἐπισκέπτομαι V-2FPI-3S'));
    });

    it('reads the first aorist infinitive of a stem in -η-: ἐξαμαρτῆσαι (Ecc.5:5#7), ἐκβλαστῆσαι, οἰκτειρῆσαι, καταβοσκῆσαι', () => {
      expect(listed('ἐξαμαρτῆσαι')).toContain(nfc('ἐξαμαρτάνω V-AAN'));
      expect(listed('ἐκβλαστῆσαι')).toContain(nfc('ἐκβλαστάνω V-AAN'));
      expect(listed('οἰκτειρῆσαι')).toContain(nfc('οἰκτείρω V-AAN'));
      expect(listed('οἰκτειρήσαι')).toContain(nfc('οἰκτείρω V-AAN'));
      expect(listed('καταβοσκῆσαι')).toContain(nfc('καταβόσκω V-AAN'));
    });

    it('reads the perfect second person singular of a lengthened stem, a liquid verb and a dental: ᾔτησαι (1Ki.2:22#15), ἐξῄρησαι (Eze.33:9#30), διαμεμαρτύρησαι (Exo.19:23#19), κεκόμισαι (Eze.16:58#8)', () => {
      expect(listed('ᾔτησαι')).toContain(nfc('αἰτέω V-RPI-2S'));
      expect(listed('ἐξῄρησαι')).toContain(nfc('ἐξαιρέω V-RPI-2S'));
      expect(listed('διαμεμαρτύρησαι')).toContain(nfc('διαμαρτύρομαι V-RPI-2S'));
      expect(listed('κεκόμισαι')).toContain(nfc('κομίζω V-RPI-2S'));
    });

    it('reads the aorist passive participle, feminine plural: ἀφορισθεῖσαι (Jos.16:9#5), καταλειφθεῖσαι (Jer.45:22#7)', () => {
      expect(listed('ἀφορισθεῖσαι')).toContain(nfc('ἀφορίζω V-APP-NPF'));
      expect(listed('καταλειφθεῖσαι')).toContain(nfc('καταλείπω V-APP-NPF'));
    });

    it('offers nothing to a form that is none of these: λύω', () => {
      expect(listed('λύω').some((x) => x.includes('FPI') || x.includes('RPI-2S'))).toBe(false);
    });
  });

  describe('completeReadings: the nominals of the Septuagint listing: an irregular dative plural, the interrogative neuter plural, the comparative plural (mw-u2w5klk.499)', () => {
    const cand = (lemma: string, morph: string, extra: Partial<WordCandidate> = {}): WordCandidate => ({ lemma: nfc(lemma), morph, support: 1, share: 1, via: ['a rule'], ...extra });
    const row = (n: number, lemma: string, pos: string): string => `G${9600 + n}\tG${9600 + n} =\tG${9600 + n}\t${lemma}\tx\tG:${pos}\tgloss\t`;
    const lexicon = readTbesg(
      [
        ['θυγάτηρ', 'N-F'], ['μήτηρ', 'N-F'], ['πατήρ', 'N-M'], ['ἀνήρ', 'N-M'], ['μυκτήρ', 'N-M'], ['πῆχυς', 'N-M'], ['ἥμισυς', 'A'], ['ἔκθεσις', 'N-F'], ['δύω', 'V'],
        ['ἥσσων', 'A'], ['πλείων', 'A'], ['σώφρων', 'A'], ['κρείσσων', 'A'],
        ['αἰχμάλωτος', 'A'], ['ῥῆγμα', 'N-N'], ['ἐλπίς', 'N-F'], ['λαμπάς', 'N-F'], ['τρίτος', 'A'],
      ]
        .map(([l, p], i) => row(i, l, p))
        .join('\n'),
    );
    const parser = { lexicon, ntPos: new Map<string, Set<string>>() };
    const listed = (form: string, candidates: WordCandidate[] = []): string[] => {
      const word = { ref: 'x', candidates, notes: candidates.length ? ['not in the New Testament: for the parser'] : [NOTE_NO_CANDIDATE] };
      return completeReadings([word], () => nfc(form), undefined, parser)[0].candidates.map((c) => `${c.lemma} ${c.morph}`);
    };

    it('reads the dative plural of an irregular stem that drops its vowel: θυγατράσιν (Gen.31:43#33) is θυγάτηρ N-DPF, μητράσιν, πατράσιν, ἀνδράσιν', () => {
      expect(listed('θυγατράσιν')).toContain(nfc('θυγάτηρ N-DPF'));
      expect(listed('θυγατράσι')).toContain(nfc('θυγάτηρ N-DPF'));
      expect(listed('μητράσιν')).toContain(nfc('μήτηρ N-DPF'));
      expect(listed('πατράσιν')).toContain(nfc('πατήρ N-DPM'));
      expect(listed('ἀνδράσιν')).toContain(nfc('ἀνήρ N-DPM'));
    });

    it('reads the dative plural in -ῆρσιν and in -εσιν of a stem in -υς: μυκτῆρσιν, πήχεσιν, ἡμίσεσιν', () => {
      expect(listed('μυκτῆρσιν')).toContain(nfc('μυκτήρ N-DPM'));
      expect(listed('πήχεσιν')).toContain(nfc('πῆχυς N-DPM'));
      expect(listed('ἡμίσεσιν')).toContain(nfc('ἥμισυς A-DPM'));
    });

    it('reads the dative plural of a stem in -τ- or -δ- that drops it before -σιν: αἰχμάλωσιν (Ezr.5:5#8) is αἰχμάλωτος A-DPM, ἐλπίσιν ἐλπίς N-DPF, and ῥάγμασιν (Amo.6:11#17) is ῥῆγμα N-DPN (mw-u2w5klk.554)', () => {
      expect(listed('αἰχμάλωσιν')).toEqual(expect.arrayContaining([nfc('αἰχμάλωτος A-DPM'), nfc('αἰχμάλωτος A-DPN')]));
      expect(listed('ἐλπίσιν')).toContain(nfc('ἐλπίς N-DPF'));
      expect(listed('λαμπάσιν')).toContain(nfc('λαμπάς N-DPF'));
      expect(listed('ῥάγμασιν')).toContain(nfc('ῥῆγμα N-DPN'));
      expect(listed('ῥήγμασιν')).toContain(nfc('ῥῆγμα N-DPN'));
      expect(listed('τρισίν').some((x) => x.includes('τρίτος'))).toBe(false);
    });

    it('reads the accusative singular of a noun in -σις: ἔκθεσιν is ἔκθεσις N-ASF', () => {
      expect(listed('ἔκθεσιν')).toContain(nfc('ἔκθεσις N-ASF'));
    });

    it('reads a noun in -σις from the form alone when TBESG lacks it and the word has no candidate: ἐπικράτησιν (mw-u2w5klk.553) is ἐπικράτησις N-ASF, as is ἔκθεσιν with no lexicon row', () => {
      expect(listed('ἐπικράτησιν')).toContain(nfc('ἐπικράτησις N-ASF'));
      const bare = readTbesg(row(0, 'δύω', 'V'));
      const word = { ref: 'x', candidates: [], notes: [NOTE_NO_CANDIDATE] };
      const got = completeReadings([word], () => nfc('ἔκθεσιν'), undefined, { lexicon: bare, ntPos: new Map<string, Set<string>>() })[0].candidates.map((c) => `${c.lemma} ${c.morph}`);
      expect(got).toContain(nfc('ἔκθεσις N-ASF'));
    });

    it('does not read a noun from the form alone when the word has a candidate or the form is a verb that ends in -ωσιν: λύωσιν, a name, a short stem', () => {
      expect(listed('ἐπικράτησιν', [cand('ἐπικρατέω', 'V-AAS-3P')]).some((x) => x.includes('N-ASF'))).toBe(false);
      expect(listed('λύωσιν').some((x) => x.includes('N-ASF'))).toBe(false);
      expect(listed('Ἐπικράτησιν').some((x) => x.includes('ἐπικράτησις') || x.includes('Ἐπικράτησις'))).toBe(false);
      expect(listed('ησιν').some((x) => x.includes('N-ASF'))).toBe(false);
    });

    it('does not make a noun of a verb in -σιν: δύσουσιν, nor a dative of a form that is a nominative: θυγάτηρ', () => {
      expect(listed('δύσουσιν').some((x) => x.includes('N-'))).toBe(false);
      expect(listed('θυγάτηρ', [cand('θυγάτηρ', 'N-NSF')]).some((x) => x.includes('DP'))).toBe(false);
    });

    it('gives the interrogative τίνα (Job.23:5#9) its neuter plural accusative, and the indefinite τινά its neuter plural', () => {
      const got = listed('τίνα', [cand('τίς', 'I-ASM'), cand('τίς', 'I-ASF'), cand('τίς', 'I-NPN'), cand('τίς', 'I-VPN', { support: 0 })]);
      expect(got).toContain(nfc('τίς I-APN'));
      expect(got).toEqual(expect.arrayContaining([nfc('τίς I-ASM'), nfc('τίς I-NPN')]));
      const indefinite = listed('τινὰ', [cand('τις', 'X-ASM'), cand('τις', 'X-ASF')]);
      expect(indefinite).toEqual(expect.arrayContaining([nfc('τις X-NPN'), nfc('τις X-APN')]));
      expect(indefinite.some((x) => x.includes('I-'))).toBe(false);
    });

    it('does not give another form of τίς a neuter plural: τίνος', () => {
      expect(listed('τίνος', [cand('τίς', 'I-GSM')]).some((x) => x.includes('PN'))).toBe(false);
    });

    it('reads the plural of a comparative with no candidate: ἥττονες (Job.20:10#5) is ἥσσων A-NPM-C, whichever way the Septuagint doubles its sigma', () => {
      const got = listed('ἥττονες');
      expect(got).toEqual(expect.arrayContaining([nfc('ἥσσων A-NPM-C'), nfc('ἥσσων A-NPF-C')]));
      expect(listed('ἥσσονας')).toContain(nfc('ἥσσων A-APM-C'));
      expect(listed('κρείττονες')).toContain(nfc('κρείσσων A-NPM-C'));
      expect(listed('πλείονες')).toContain(nfc('πλείων A-NPM-C'));
      expect(listed('ἥττους')).toContain(nfc('ἥσσων A-NPM-C'));
    });

    it('gives a comparative parsing only to a comparative: σώφρονες is σώφρων and not a degree', () => {
      expect(listed('σώφρονες').some((x) => x.endsWith('-C'))).toBe(false);
    });
  });

  describe('words already chosen keep their rows', () => {
    const pendingOf = (ref: string, lemma: string, morph: string) => ({ ref, candidates: [{ lemma: nfc(lemma), morph, support: 1, share: 1, via: ['a rule'] }], notes: ['not in the New Testament: for the parser'] });

    it('applyChoices over pending words that gained candidates beside refuses nothing it took before, and chooses the same lemma and parsing', () => {
      const pending = [pendingOf('Psa.1:1#1', 'ἄστρον', 'N-NPN'), pendingOf('Psa.1:1#2', 'ἐγκαταλείπω', 'V-PAS-2S'), pendingOf('Psa.1:1#3', 'ταλαίπωρος', 'A-NSM')];
      // a choice among the old candidates, a guess with no lemma (one lemma between the candidates: it took that one), and a choice of the lemma named
      const rows = readChoices('Psa.1:1#1\tN-NPN\nPsa.1:1#2\tV-2AAS-2S\t\tguess\nPsa.1:1#3\tA-NSM\tταλαίπωρος\n', 'psa-01.tsv');
      const before = applyChoices(pending, rows);
      expect(before.refused).toEqual([]);
      const grown = completeReadings(
        pending,
        (ref) => nfc({ 'Psa.1:1#1': 'ἄστρα', 'Psa.1:1#2': 'ἐγκαταλίπῃς', 'Psa.1:1#3': 'ταλαίπωρος' }[ref]!),
        new Map([
          [nfc('ἄστρα'), { analyses: [], unmapped: 0 }],
          [nfc('ἐγκαταλίπῃς'), { analyses: [{ lemma: nfc('ἐγκαταλείπω'), code: 'V-2AAS-2S' }, { lemma: nfc('ἐγκαταλίπτω'), code: 'V-PAS-2S' }], unmapped: 0 }],
          [nfc('ταλαίπωρος'), { analyses: [{ lemma: nfc('ταλαίπωρος'), code: 'A-NSF' }], unmapped: 0 }],
        ]),
      );
      expect(grown[1].candidates.length).toBeGreaterThan(1);
      const after = applyChoices(grown, rows);
      expect(after.refused).toEqual([]);
      expect(after.chosen.map((w) => `${w.ref} ${w.lemma} ${w.morph}`)).toEqual(before.chosen.map((w) => `${w.ref} ${w.lemma} ${w.morph}`));
    });

    it('a guess that names no lemma still takes the one lemma of the word’s own candidates when readings of other lemmas were added beside them', () => {
      const pending = [pendingOf('Psa.1:1#1', 'ἐγκαταλείπω', 'V-PAS-2S')];
      const rows = readChoices('Psa.1:1#1\tV-AAS-2S\t\tguess\n', 'psa-01.tsv');
      const before = applyChoices(pending, rows);
      expect(before.chosen.map((w) => w.lemma)).toEqual([nfc('ἐγκαταλείπω')]);
      const grown = completeReadings(pending, () => nfc('ἐγκαταλίπῃς'), new Map([[nfc('ἐγκαταλίπῃς'), { analyses: [{ lemma: nfc('κατατίθημι'), code: 'V-2AAS-2S' }], unmapped: 0 }]]));
      expect(grown[0].candidates).toHaveLength(2);
      const after = applyChoices(grown, rows);
      expect(after.refused).toEqual([]);
      expect(after.chosen.map((w) => `${w.lemma} ${w.morph}`)).toEqual([nfc('ἐγκαταλείπω V-AAS-2S')]);
    });
  });
});
