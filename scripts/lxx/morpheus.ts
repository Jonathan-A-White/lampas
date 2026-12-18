// scripts/lxx/morpheus.ts — Morpheus, the Perseus Project's analyzer, as the second method on the words with no candidate (docs/lxx-derivation.md, 'Morpheus';
// docs/sources/lxx-derivation-probe.md, 'Lampas's paradigm data, or an open analyzer?' and 'Error checks', 2(d); story mw-u2w5klk.6).
// Morpheus (https://github.com/perseids-tools/morpheus, commit ab6898ffed335fc6169fa02c9940657a9b5a78e0, MPL-2.0) is a BUILD TOOL: derive.ts runs it from its
// Docker image over the forms layers 1 and 2 leave with no candidate and over the guesses in the choices files, maps what it prints to TAGNT's codes where
// the mapping is one reading to one code, and keeps the result in data/lxx/morpheus/m<MAPPING_VERSION>/<book>.tsv (git-ignored, a derived cache). Its analyses reach the data as
// candidates, never its code or its tables. When Docker or the image is absent the step is skipped with one line and nothing else changes. Nothing of it is in
// the app. The tests never run it (tests/fixtures/lxx/morpheus-sample.tsv stands for its output).
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { dictionaryLemma } from './parser';
import { bareOf, hasLower, keyOf, PUNCT } from './swete';

export const MORPHEUS = {
  repo: 'https://github.com/perseids-tools/morpheus',
  commit: 'ab6898ffed335fc6169fa02c9940657a9b5a78e0',
  licence: 'MPL-2.0',
  /** The image the step runs: the pinned commit built from the repository's own Dockerfile (LAMPAS_MORPHEUS_IMAGE names another, such as perseidsproject/morpheus). */
  image: 'lampas-morpheus',
  build: 'docker build -t lampas-morpheus https://github.com/perseids-tools/morpheus.git#ab6898ffed335fc6169fa02c9940657a9b5a78e0',
};

/** Where the caches are kept: data/lxx/morpheus, one directory a mapping (morpheusCacheFile), under the derivation's output directory. */
export const MORPHEUS_DIR = join('data', 'lxx', 'morpheus');

/** Note on a word that Morpheus gave candidates. */
export const NOTE_MORPHEUS = 'morpheus: candidates from the second method, for the model';

// ---------------------------------------------------------------------------------------------------------------------------------- beta code

const LETTERS: Readonly<Record<string, string>> = {
  α: 'a', β: 'b', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'h', θ: 'q', ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'c', ο: 'o', π: 'p', ρ: 'r', σ: 's', ς: 's', τ: 't', υ: 'u', φ: 'f', χ: 'x', ψ: 'y', ω: 'w',
};
const GREEK_OF: Readonly<Record<string, string>> = Object.fromEntries(Object.entries(LETTERS).filter(([g]) => g !== 'ς').map(([g, b]) => [b, g]));
/** The marks of beta code, by their combining characters, in the order a letter carries them: breathing, diaeresis, accent, iota subscript. */
const MARKS: ReadonlyArray<readonly [string, string]> = [
  ['̓', ')'],
  ['̔', '('],
  ['̈', '+'],
  ['́', '/'],
  ['̀', '\\'],
  ['͂', '='],
  ['ͅ', '|'],
];
const MARK_OF = new Map(MARKS.map(([u, b]) => [b, u]));
const COMBINING = new Map(MARKS);

/** Greek as Perseus beta code (`ἐξέθρεψεν` is `e)ce/qreyen`, `Γενηθήτωσαν` is `*genhqh/twsan`); undefined when the form holds a character beta code has no letter for. */
export function toBeta(greek: string): string | undefined {
  let out = '';
  for (const unit of greek.normalize('NFD').match(/\P{M}\p{M}*/gu) ?? []) {
    const base = unit[0];
    const letter = LETTERS[base.toLowerCase()];
    if (!letter) {
      if (base === "'" || base === '’') {
        out += "'";
        continue;
      }
      return undefined;
    }
    const present = new Set([...unit.slice(1)].map((c) => COMBINING.get(c)).filter((b): b is string => Boolean(b)));
    if ([...unit.slice(1)].some((c) => !COMBINING.has(c))) return undefined;
    const marks = MARKS.map(([, b]) => b).filter((b) => present.has(b)).join('');
    out += base !== base.toLowerCase() ? `*${marks}${letter}` : `${letter}${marks}`;
  }
  return out;
}

/** Beta code as NFC Greek, a final sigma where a word ends; the marks of quantity (`_`, `^`) and a homograph number (`pa/reimi1`, `edo#1`) are dropped. */
export function fromBeta(beta: string): string {
  let out = '';
  let capital = false;
  let marks = '';
  for (const c of beta.replace(/#?\d+$/, '').replace(/[_^]/g, '')) {
    if (c === '*') capital = true;
    else if (MARK_OF.has(c)) {
      if (capital) marks += MARK_OF.get(c);
      else out += MARK_OF.get(c);
    } else if (GREEK_OF[c.toLowerCase()]) {
      out += (capital ? GREEK_OF[c.toLowerCase()].toUpperCase() : GREEK_OF[c.toLowerCase()]) + marks;
      capital = false;
      marks = '';
    } else out += c === "'" ? '\u2019' : c;
  }
  return out.replace(/σ(?=\p{M}*$)/u, 'ς').normalize('NFC');
}

/**
 * The form as the cache and Morpheus see it: the look-up key (punctuation and brackets off, grave read as acute, an enclitic's second accent dropped, NFC) with
 * the capital that begins a word written with lower case kept (`Γενηθήτωσαν`): a name is looked up as `*`-and-letter. A word all in capitals is lower case.
 */
export function morpheusKey(form: string): string {
  const key = keyOf(form);
  const bare = form.replace(PUNCT, '');
  const first = [...bare][0];
  return first && first !== first.toLowerCase() && hasLower(bare) ? (key.charAt(0).toUpperCase() + key.slice(1)).normalize('NFC') : key;
}

// -------------------------------------------------------------------------------------------------------------------------------- its output

/** One `<NL>` segment of Morpheus's Perseus-format output, split into its fields: `N pai=s  masc/fem nom/voc pl<TAB><TAB>indeclform<TAB>irreg_decl3`. */
export interface RawAnalysis {
  /** N (noun, adjective, pronoun, article, indeclinable), V, P (participle), E (an English gloss of an N) */
  pos: string;
  /** the last of the comma-separated names it gives, in beta code: the lemma */
  lemma: string;
  features: string;
  dialects: string;
  flags: string;
  classes: string;
}

/** A segment (the text between `<NL>` and `</NL>`) as fields; undefined when it is not one. */
export function parseAnalysis(segment: string): RawAnalysis | undefined {
  const [head, dialects = '', flags = '', classes = ''] = segment.split('\t');
  const m = /^([A-Z])\s+(\S+)\s*(.*)$/.exec(head);
  if (!m) return undefined;
  return { pos: m[1], lemma: m[2].split(',').at(-1)!, features: m[3].trim(), dialects: dialects.trim(), flags: flags.trim(), classes: classes.trim() };
}

export interface CrunchEntry {
  /** the line cruncher echoed: the form it was asked about */
  input: string;
  raws: RawAnalysis[];
}

/**
 * Cruncher's output: for each form it KNOWS an echo line, then its `<NL>…</NL>` segments. A form it does not know has no line on standard output at all (cruncher
 * says it on standard error, which `crunch` does not return), so with `inputs` an input without an echo is an entry with no readings, and the echoes must be
 * inputs, in that order. Without `inputs` the entries are the echoes (an unknown form is not seen).
 */
export function parseCruncher(output: string, inputs?: readonly string[]): CrunchEntry[] {
  const echoed: CrunchEntry[] = [];
  for (const line of output.split('\n')) {
    if (!line.trim()) continue;
    if (!line.startsWith('<NL>')) {
      echoed.push({ input: line.trim(), raws: [] });
      continue;
    }
    const entry = echoed.at(-1);
    if (!entry) throw new Error(`Morpheus: an analysis before any form: ${line}`);
    for (const m of line.matchAll(/<NL>(.*?)<\/NL>/g)) {
      const raw = parseAnalysis(m[1]);
      if (raw) entry.raws.push(raw);
    }
  }
  if (!inputs) return echoed;
  const entries: CrunchEntry[] = [];
  let next = 0;
  for (const input of inputs) {
    if (echoed[next]?.input === input) entries.push(echoed[next++]);
    else entries.push({ input, raws: [] });
  }
  if (next !== echoed.length) throw new Error(`Morpheus answered '${echoed[next].input}' where it was not asked, or out of order (${echoed.length} echoes for ${inputs.length} forms)`);
  return entries;
}

// -------------------------------------------------------------------------------------------------------------------------------- the mapping

export interface Mapped {
  /** NFC */
  lemma: string;
  /** TAGNT's code, a noun's semantic tags dropped */
  code: string;
}

const CASES: Readonly<Record<string, string>> = { nom: 'N', gen: 'G', dat: 'D', acc: 'A', voc: 'V' };
const GENDERS: Readonly<Record<string, string>> = { masc: 'M', fem: 'F', neut: 'N' };
const NUMBERS: Readonly<Record<string, string>> = { sg: 'S', pl: 'P' };
const PERSONS: Readonly<Record<string, string>> = { '1st': '1', '2nd': '2', '3rd': '3' };
const TENSES: Readonly<Record<string, string>> = { pres: 'P', imperf: 'I', fut: 'F' };
const VOICES: ReadonlySet<string> = new Set(['act', 'mid', 'pass', 'mp']);
const MOODS: Readonly<Record<string, string>> = { ind: 'I', subj: 'S', opt: 'O', imperat: 'M', inf: 'N', part: 'P' };
/**
 * Morpheus's ending tables of adjectives (stemlib/Greek/endtables); every other table that holds a case and number is a noun's. Tables that hold only adjective stems are in it: the verbal
 * adjectives in -τός and -τέος (`verb_adj1`, `verb_adj2`) and the u-stem `us_u` (πολύς). Tables that hold both kinds are not (stemsrc/nom*: `us_uos` 145 noun stems to 14 adjective, `is_idos`, `s_tos`,
 * `s_dos`, `c_kos`, `pous_podos` 61 to 25 the other way), for a reading names its table and not its stem's kind.
 */
const ADJECTIVE_TABLES: ReadonlySet<string> = new Set([
  'os_h_on', 'os_a_on', 'os_on', 'oos_oh_oon', 'oos_oon', 'eos_eh_eon', 'us_eia_u', 'us_u', 'verb_adj1', 'verb_adj2', 'hs_es', 'wn_on', 'wn_on_comp', 'wn_ousa_on', 'ws_wn', 'ws_wn_long', 'as_asa_an', 'eis_essa',
  'hn_eina_en', 'heis_hessa', 'oeis_oessa', 'ous_ontos', 'is_idos_adj', 'is_itos_adj', 'n_nos_adj', 'art_adj', 'irreg_adj3',
]);
/** The class after `indeclform`: the indeclinable words the mapping covers. */
const INDECLINABLE: Readonly<Record<string, readonly string[]>> = { conj: ['CONJ'], particle: ['PRT', 'CONJ'], adverb: ['ADV'], prep: ['PREP'] };
/** The ending tables and classes of Morpheus's pronouns (personal, reflexive, demonstrative, relative, indefinite, interrogative): not mapped, TAGNT's codes for them are of their own kinds. */
const PRONOUN_CLASSES: ReadonlySet<string> = new Set(['pron1', 'pron_adj1', 'pron_adj3', 'demonstr', 'relative', 'indef', 'interrog', 'reflex']);
/**
 * Lemmas Morpheus declines as a noun or an adjective (αὐτός is `fem nom pl`, class art_adj) where TAGNT gives every form a pronoun's code of its own (P-, D-, S-, F-, C-,
 * K-, Q-, I-): a candidate with N- or A- would be false. Found as the cache's mapped lemmas that TAGNT never writes with that kind of code, in the sweep's 11,091 readings, and
 * in the known-answer chapters (Jhn.1, Rom.8): the personal, demonstrative, possessive, reflexive, reciprocal, correlative and interrogative pronouns and adjectives. By bare letters.
 */
const PRONOUN_LEMMAS: ReadonlySet<string> = new Set(
  ['αὐτός', 'ἐκεῖνος', 'οὗτος', 'ὅδε', 'ἐμός', 'σός', 'ἡμός', 'ὑμός', 'ὅσος', 'πόσος', 'οἷος', 'τοσοῦτος', 'ποῖος', 'ἀλλήλων', 'ἑαυτοῦ', 'σαυτοῦ', 'ἐμαυτοῦ'].map(bareOf),
);
/**
 * The ending tables of an athematic verb's aorist (τίθημι, ἵημι, ἵστημι, δίδωμι and their compounds: θές, ὑποστῇ, παρῇς; story mw-u2w5klk.287). They say neither first nor second, as `aor1` and
 * `aor2` do. TAGNT writes these verbs' aorist as the second (V-2AAI-3S ἔστη, V-2AAM-2S θές, V-2AAS-3S παρῇ), and the indicative active of τίθημι, δίδωμι and ἵημι also as the first
 * (the κ-aorist, V-AAI-1S ἔθηκα, ἔδωκα, ἀφῆκα): `kAorist`.
 */
const ATHEMATIC_AORISTS: ReadonlySet<string> = new Set(['emi_aor', 'ami_aor', 'ath_secondary', 'irreg_mi']);
/** Whether an aorist indicative active has a κ before its ending (ἔθηκα, ἔδωκαν, ἀφῆκεν): the first aorist an athematic verb makes in the indicative active. */
export const kAorist = (form: string): boolean => /κ(?:α|ας|ε|εν|αμεν|ατε|ασιν?)$/u.test(form.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase());

/** More readings than this from one segment (every gender and case it lists) are too loose to be candidates. */
const MAX_READINGS = 6;
/** The flags of a noun or adjective reading that leave it one reading to one code: a contracted form, an enclitic, a movable nu, an alpha privative. */
const NOUN_FLAGS: ReadonlySet<string> = new Set(['contr', 'enclitic', 'nu_movable', 'a_priv', 'poetic']);
/** The tables of a noun or adjective whose forms Morpheus lists one by one and flags `indeclform` (class `irreg_decl3`, `irreg_adj3`). */
const IRREGULAR_TABLES: ReadonlySet<string> = new Set(['irreg_decl3', 'irreg_adj3']);

const words = (s: string): string[] => s.split(/[\s,]+/).filter(Boolean);
/** `masc/fem` as ['M', 'F']; undefined when a part is not in the table (the dual). */
function letters(token: string, table: Readonly<Record<string, string>>): string[] | undefined {
  const out = token.split('/').map((t) => table[t]);
  return out.every(Boolean) ? out : undefined;
}

interface Declined {
  cases: string[];
  numbers: string[];
  genders: string[];
}

/** The case, number and gender of a noun, adjective, article or participle ('masc/neut gen sg'); undefined when a word is not one the table knows, or a part is missing. */
function declined(tokens: readonly string[]): Declined | undefined {
  const got: Partial<Declined> = {};
  for (const t of tokens) {
    const g = letters(t, GENDERS);
    const c = letters(t, CASES);
    const n = letters(t, NUMBERS);
    if (g && !got.genders) got.genders = g;
    else if (c && !got.cases) got.cases = c;
    else if (n && !got.numbers) got.numbers = n;
    else return undefined;
  }
  if (!got.cases || !got.numbers || !got.genders) return undefined;
  return { cases: got.cases, numbers: got.numbers, genders: got.genders };
}

/** TAGNT's order for a declined word: case, number, gender (N-ASF, T-GSM, a participle's V-PAP-GPF). */
const ordered = (d: Declined): string[] => d.genders.flatMap((g) => d.cases.flatMap((c) => d.numbers.map((n) => `${c}${n}${g}`)));

/**
 * One reading of Morpheus as TAGNT's codes, or the reason it is not one reading to one code (`unmappedWhy`). Mapped: a finite verb, an infinitive and a participle
 * of the present, imperfect, future and aorist (first or second by the ending table, passive by `aor_pass`); a noun; an adjective (by the ending table); the
 * article; a conjunction, a particle, an adverb and a preposition; a noun or adjective whose forms Morpheus lists one by one (`indeclform`, class `irreg_decl3`). A list of genders or cases in one reading is a code each (at most MAX_READINGS). The perfect
 * (story mw-u2w5klk.32) is TAGNT's R: an active one is R when `form` (the Greek form asked, NFC) has a κ before its ending (firstPerfect) and R and 2R otherwise, for Morpheus's
 * perf_act table holds both and without the form it cannot be told; a middle or passive one is R. Not mapped: the dual, a comparative or superlative, a dialect without
 * Attic, an unaugmented form, a pluperfect or future perfect (TAGNT's L and 2L, and the future perfect it has no code for; the tenses still left out), a pronoun, a numeral, an English gloss, anything else.
 * Deponents are not told either: the passive of a deponent verb maps to P where TAGNT writes O (the report's 'differed' shows it).
 */
export function mapAnalysis(raw: RawAnalysis, form?: string): Mapped[] | undefined {
  const r = mapReading(raw, form);
  return typeof r === 'string' ? undefined : r;
}

/** Why a reading is left out, in a word or two (a class of `unmappedWhy`); undefined when the mapping covers it. */
export function unmappedWhy(raw: RawAnalysis, form?: string): string | undefined {
  const r = mapReading(raw, form);
  return typeof r === 'string' ? r : undefined;
}

/** The tenses of Morpheus that no TAGNT code is made for, by the name the report uses. */
const LEFT_OUT_TENSES: Readonly<Record<string, string>> = { plup: 'pluperfect', futperf: 'future perfect' };

/**
 * Whether an active perfect's form is a first perfect, TAGNT's R: a κ stands before its ending (λέλυκα, πεποίηκεν, λελυκώς, ἐγνωκέναι). The second perfect (γέγονα, πέποιθα,
 * ἀκήκοα) has none. Morpheus's `perf_act` is one table for both. 13 of TAGNT's 163 second perfects have a κ (ἀκηκόαμεν); 302 of its 681 first perfects have none (οἶδα, ἕστηκα),
 * which is why a form without one is offered as both.
 */
export function firstPerfect(form: string): boolean {
  const bare = form.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  return /κ(?:α|ας|ε|εν|αμεν|ατε|ασιν?|εναι|ως|ος|ο|οτ[^κ]*|υι[^κ]*)$/u.test(bare);
}

/**
 * TAGNT's voice letters for Morpheus's voice (one reading to each). Morpheus prints `mp` for a form that is middle or passive, and for a deponent verb in every tense;
 * TAGNT, which says what the form is, writes `N` for a deponent's present and imperfect, `D` (middle deponent) or `O` (passive deponent) for its aorist and future,
 * and `P` or `M` for any other verb: its `E` (the form is middle or passive) is rare, so it is not offered. A deponent is told by its lemma ending in -μαι.
 * A deponent's perfect (tense `R`, story mw-u2w5klk.32) is `N` or `P` in TAGNT (13 and 11 of its words, `D` and `M` one each), never the `D` and `O` of its aorist and future.
 */
export function voicesOf(voice: string, tense: string, lemma: string): string[] {
  const deponent = /μαι$/.test(lemma);
  if (voice === 'mp' && deponent && /R$/.test(tense)) return ['N', 'P'];
  const later = tense !== 'P' && tense !== 'I';
  if (voice === 'act') return ['A'];
  if (voice === 'mid') return deponent ? ['M', 'D'] : ['M'];
  if (voice === 'pass') return deponent && later ? ['P', 'O'] : ['P'];
  return deponent ? (later ? ['D', 'O'] : ['N']) : ['P', 'M'];
}

const bareForm = (form: string): string => form.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Whether a present subjunctive of this person and number is written as the indicative of the same voice: an α-verb (aw_pr) in every person, an ο-verb (ow_pr) in the 2nd and 3rd singular active and the 2nd singular middle or passive. */
function contractSubjunctiveIsIndicative(classes: readonly string[], voice: string, person: string, number: string): boolean {
  if (classes.includes('aw_pr')) return true;
  if (!classes.includes('ow_pr') || number !== 'S') return false;
  return voice === 'act' ? person === '2' || person === '3' : person === '2';
}

/**
 * Morpheus prints the aorist passive imperative second plural (-θητε) only as the unaugmented, Ionic and Homeric indicative of the same spelling (πορεύθητε, λύθητε; the
 * -θητι of the singular and the -θήτω, -θήτωσαν it prints as the imperative they are), so the reading it gives for such a form is TAGNT's imperative too: story mw-u2w5klk.405, .412.
 */
function aoristPassiveImperative(raw: RawAnalysis, form?: string, lemma?: string): boolean {
  if (raw.pos !== 'V' || !words(raw.flags).includes('unaugmented') || words(raw.features).join(' ') !== 'aor ind pass 2nd pl') return false;
  if (form === undefined) return true;
  // the imperative has no augment, so it begins as its verb does: ἐπορεύθητε is πορεύομαι's augmented indicative, and the unaugmented reading Morpheus also gives it, of ἐφορεύω, is none of the imperative's (story mw-u2w5klk.436)
  if (lemma !== undefined && bareForm(form).slice(0, 2) !== bareForm(lemma).replaceAll('-', '').slice(0, 2)) return false;
  return /θητε$/u.test(bareForm(form));
}

/**
 * Lemmas Morpheus's own lexicon names wrongly, by the NFC lemma it prints, and the dictionary lemma each is (story mw-u2w5klk.477, repaired further by .494, a fold of .374 and .483; parseAnalysis is right to take the
 * last of the names it gives: the real cruncher prints `V e)pw/xato  aor ind act 3rd pl` for every form of ἐπέχω, and `P kata/-li/ptomai  perf part mp` for the perfect middle or passive of καταλείπω,
 * ἐκλείπω and ὑπολείπω, a verb λίπτομαι that is none). A verb in -ω is no deponent: voicesOf gives its perfect P or M. Three kinds are here: (1) a later principal part for the verb (ἀφεστήξω for every
 * ἀφίστημι form, ἀποσταίη among them); (2) a made-up verb or a hyphenated compound whose stem is no verb (κατά-λιπάω for κατελίπησαν, ἀνά-ἱστάω for ἀνιστᾷ, ἐκ-ἐραυνάω, διά-νέω), whose right
 * lemma is a joined compound (written without the hyphen), or another hyphenated lemma of the same form that TBESG has joined (ἐκ-κεντάω is ἐκ-κεντέω: complete.ts joins it); (3) a reading that belongs to
 * no verb of the form (ἐπί-οἰάω for ἀπεποιήσω), whose right lemma is '' and which is left out, an `unmapped` reading. A hyphenated lemma TBESG has when joined (ἐν-ἰσχύω, κατά-σκέπτομαι) is not here:
 * complete.ts joins it for the listing, and the rows of the choices files name it. A choices row never names a lemma written here as wrong (tests/unit/lxx-morpheus.test.ts).
 */
/**
 * Nouns Morpheus lists under their plural, by the NFC lemma it prints and the dictionary lemma (story mw-u2w5klk.901): μυξωτῆρες is printed for μυξωτήρων (Zec.4:12#21), the "snuffers"
 * of the lampstand, whose lemma is μυξωτήρ. Part of MORPHEUS_LEMMAS for a fresh mapping; `parseCache` applies it too, because the cache holds the mapped lemma and a host with no Docker
 * cannot rebuild it (so no MAPPING_VERSION bump).
 */
export const MORPHEUS_PLURAL_LEMMAS: ReadonlyMap<string, string> = new Map([['μυξωτῆρες', 'μυξωτήρ']].map(([wrong, right]) => [wrong.normalize('NFC'), right.normalize('NFC')] as const));

export const MORPHEUS_LEMMAS: ReadonlyMap<string, string> = new Map(
  [
    ['ἐπώχατο', 'ἐπέχω'],
    ['κατά-λίπτομαι', 'καταλείπω'],
    ['ὑπό-λίπτομαι', 'ὑπολείπω'],
    ['ἐκ-λίπτομαι', 'ἐκλείπω'],
    ['διά-πετάζω', 'διά-πετάννυμι'],
    ['ἐπί-οἰάω', ''],
    ['ἀνά-ἱστάω', 'ἀνίστημι'],
    ['διά-νέω', 'διανήθω'],
    ['ἐκ-κεντάω', 'ἐκ-κεντέω'],
    ['ἐκ-ἐραυνάω', 'ἐξερευνάω'],
    ['ὑπέρ-εἶδον', 'ὑπεροράω'],
    ['ὑπέρ-ἰδέω', 'ὑπεροράω'],
    ['μετά-ἐπιμελέομαι', 'μεταμέλλομαι'],
    ['εἰσ-χάω', ''],
    ['ἀπό-ἰσχνέομαι', ''],
    ['κατά-ἁγιάζω', 'καθαγιάζω'],
    ['ἀπό-ἐτάζω', ''],
    ['ἐκ-ἡλιάζομαι', 'ἐκ-ἡλιάζω'],
    ['ἐκ-σαρκίζω', 'ἐκσαρκίζομαι'],
    ['σύν-ἐπισκέπτομαι', 'συνεπισκέπτομαι'],
    ['ἐπί-σκεπάω', ''],
    ['ἀνά-ὀχλέω', ''],
    ['σύν-σχάζω', ''],
    ['σύν-σχάω', ''],
    ['ἐν-νοσσεύω', 'ἐννοσσεύω'],
    ['ἀπό-συνάγνυμι', 'ἀπό-συνάγω'],
    ['ἀνά-μαίνομαι', ''],
    ['ἀπό-ἅλλομαι', 'ἀφάλλομαι'],
    ['κατά-κεντάω', 'κατά-κεντέω'],
    ['ἐκ-λίζω', ''],
    ['ἐπαραρίσκω', ''],
    ['κριθάω', ''],
    ['ἐκ-λίσσομαι', ''],
    ['ἐν-πιμπλάω', 'ἐμπίμπλημι'],
    ['ἀνά-ἀφαιρέω', 'ἀναφαιρέω'],
    ['κατά-κρυβάζω', ''],
    ['ἐν-κατακρύπτω', 'ἐγκατακρύπτω'],
    ['πρόσ-ἐμπίμπρημι', 'πρόσ-ἐμπρήθω'],
    ['σύν-καταθέω', 'συγκατατίθημι'],
    ['ἐν-κρατεύω', 'ἐγκρατεύομαι'],
    ['διά-φαύζω', 'διαφαύσκω'],
    ['διά-φαύω', 'διαφαύσκω'],
    ['ἐπί-κάθημαι', 'ἐπικάθημαι'],
    ['ἐν-ἄνω', ''],
    ['κατά-σκοπεύω', 'κατασκοπεύω'],
    ['ἐκ-δανίζω', 'ἐκ-δανείζω'],
    ['παρά-ἰνόω', ''],
    ['περί-σιαλόω', 'περισιαλόω'],
    ['σύν-πορπάω', 'συμπορπάω'],
    ['ἐκ-πιεζέω', 'ἐκ-πιέζω'],
    ['ἀνά-ἐφύω', 'ἀνά-φύω'],
    ['ἀπό-καθιστάω', 'ἀποκαθίστημι'],
    ['διά-ἁφάω', ''],
    ['ἐκ-σύρω', 'ἐκσύρω'],
    ['διά-διαιτάω', 'διαιτάω'],
    ['διά-ἀναφέρω', 'διαναφέρω'],
    ['κατά-λιπάω', 'καταλείπω'],
    ['ἐκ-ἀρόω', 'ἐξαίρω'],
    ['ἐν-εὐφραίνω', 'ἐνευφραίνομαι'],
    ['ἐν-μήδομαι', ''],
    ['κατά-πανουργεύομαι', 'καταπανουργεύομαι'],
    ['σύν-δοιάζω', 'συνδυάζω'],
    ['κατά-ἀρέομαι', ''],
    ['κατά-ἐράομαι', ''],
    ['κατά-ἐρέομαι', ''],
    ['κατά-ἔραμαι', ''],
    ['κατά-ἀράζω', ''],
    ['κατά-ἐρέω', ''],
    ['εἰσ-αἱρέω', ''],
    ['διά-στόρεννυμι', 'διαστρώννυμι'],
    ['κατά-στόρεννυμι', 'καταστρώννυμι'],
    ['ἀπό-ἕζομαι', ''],
    ['κατά-ὑφαίνω', 'καθυφαίνω'],
    ['κατά-ὑφανάω', 'καθυφαίνω'],
    ['πρόσ-κυνάω', 'προσκυνέω'],
    ['ἐπί-ψοφέω', 'ἐπιψοφέω'],
    ['εἰσ-σπάω', 'εἰσσπάω'],
    ['ἀπό-σάσσω', 'ἀπό-σάττω'],
    ['ἀπό-κυλίνδω', 'ἀποκυλίω'],
    ['ἐν-πόρω', ''],
    ['ἀνά-ἰσχύω', ''],
    ['σύν-ψέω', 'συνέψω'],
    ['σύν-στάζω', ''],
    ['ἐπί-ἀπατάω', 'προσεπαπατάω'],
    ['ἀνά-εἰμί', ''],
    ['σύν-ζώννυμι', 'συζώννυμι'],
    ['ἀντί-ὑφαιρέω', 'ἀνθυφαιρέω'],
    ['ἐπί-ῥαντίζω', 'ἐπιρραντίζω'],
    ['περί-ῥαντίζω', 'περιρραντίζω'],
    ['ὑπέρ-ἀφανέω', 'ὑπερηφανέω'],
    ['σύν-κατακληρονομέω', 'συγκατακληρονομέω'],
    ['ἐν-ἐγγυάω', 'ἐνεγγυάω'],
    ['παρά-συμβάλλω', 'παρασυμβάλλω'],
    ['ἀφεστήξω', 'ἀφίστημι'],
    // a name Morpheus lists as a plural (its `-pl`: `*bore/as-pl` for βορρᾷ, `*)asta/rth-pl` for Ἀστάρταις) is the name's own lemma
    ['Βορέασ-πλ', 'Βορέας'],
    ['Ἀστάρτη-πλ', 'Ἀστάρτη'],
    ['Κιτιήσ-πλ', 'Κιτιεύς'],
  ]
    .map(([wrong, right]) => [wrong.normalize('NFC'), right.normalize('NFC')] as const)
    .concat([...MORPHEUS_PLURAL_LEMMAS]),
);

/**
 * Verbs Morpheus makes up whose PERFECT is a real verb's, by the lemma it prints and the dictionary lemma of that perfect (story mw-u2w5klk.775): ἀπό-σχάω is printed for ἀπεσχήμεθα (1Sa.21:5#12), the perfect middle of
 * ἀπέχω (ἔσχημαι is ἔχω's); its other tenses (a made-up imperfect and pluperfect of σχάω) are no reading of any form here, and stay left out (MORPHEUS_LEMMAS says '').
 */
const PERFECT_ONLY_LEMMAS: ReadonlyMap<string, string> = new Map([['ἀπό-σχάω', 'ἀπέχω']].map(([wrong, right]) => [wrong.normalize('NFC'), right.normalize('NFC')] as const));

/** A verb Morpheus lists under its Aeolic or poetic present in -πίτνω (ἐμπίτνω, ἐκπίτνω, συμπίτνω, προσπίτνω: every form of ἐμπίπτω and the others, story mw-u2w5klk.775) is the dictionary's -πίπτω. */
const POETIC_PRESENT = /^(.*)πίτνω$/u;

/** The lemma Morpheus printed, as the dictionary has it (MORPHEUS_LEMMAS; '' when the reading is no verb's at all: mapReading leaves it out); a perfect of κατά-λίπτομαι asked of a form that begins ἐγκατ- is ἐγκαταλείπω's. */
function morpheusLemma(lemma: string, form?: string, tense?: string): string {
  const printed = lemma.normalize('NFC');
  const perfect = PERFECT_ONLY_LEMMAS.get(printed);
  if (perfect !== undefined) return tense === 'perf' ? perfect : '';
  const right = MORPHEUS_LEMMAS.get(printed);
  if (right === 'καταλείπω'.normalize('NFC') && form && /^εγκατ/u.test(bareForm(form))) return 'ἐγκαταλείπω'.normalize('NFC');
  const poetic = POETIC_PRESENT.exec(right ?? printed);
  if (poetic) return `${poetic[1]}πίπτω`.normalize('NFC');
  return right ?? lemma;
}

function mapReading(raw: RawAnalysis, form?: string): Mapped[] | string {
  // Morpheus lists a middle deponent under its active -ω (πορεύω); the dictionary lemma has the -μαι voicesOf looks for (story mw-u2w5klk.372)
  const lemma = dictionaryLemma(morpheusLemma(fromBeta(raw.lemma), form, words(raw.features)[0]));
  const imperative = aoristPassiveImperative(raw, form, lemma);
  const dialects = words(raw.dialects);
  if (dialects.length && !dialects.includes('attic') && !imperative) return 'a dialect without Attic';
  const flags = words(raw.flags);
  if (flags.includes('unaugmented') && !imperative) return 'an unaugmented form';
  if (!lemma) return 'no lemma';
  if (PRONOUN_LEMMAS.has(bareOf(lemma))) return 'a pronoun';
  const tokens = words(raw.features);
  const classes = words(raw.classes);
  const done = (codes: string[], why: string): Mapped[] | string => (codes.length > 0 && codes.length <= MAX_READINGS ? codes.map((code) => ({ lemma, code })) : why);

  if (raw.pos === 'V' || raw.pos === 'P') {
    const [tenseWord, ...rest] = tokens;
    let tense = TENSES[tenseWord];
    let athematic = false;
    if (tenseWord === 'aor') {
      const second = classes.some((c) => c === 'aor2' || c === 'aor2_pass');
      const first = classes.some((c) => c === 'aor1' || c === 'aor_pass');
      athematic = !second && !first && classes.some((c) => ATHEMATIC_AORISTS.has(c));
      if (second === first && !athematic) return 'an aorist whose table does not say first or second';
      tense = second || athematic ? '2A' : 'A';
    }
    if (tenseWord === 'perf') tense = 'R';
    if (!tense) return LEFT_OUT_TENSES[tenseWord] ?? 'a tense TAGNT has no code for here';
    // Morpheus prints the mood, then the voice, then a finite verb's person and number or a participle's gender, case and number
    const moodWord = rest.find((t) => Object.hasOwn(MOODS, t));
    const voiceWord = rest.find((t) => VOICES.has(t));
    const mood = imperative ? 'M' : MOODS[moodWord ?? ''];
    if (!mood || !voiceWord) return 'no mood or voice the table knows';
    // an active perfect is R, or R and 2R when the form has no κ before its ending: perf_act is one table for TAGNT's first and second perfect
    // an athematic verb's indicative active with a κ before its ending is TAGNT's first aorist as well as its second (ἔθηκα)
    const tenses = tense === 'R' && voiceWord === 'act' && !(form && firstPerfect(form)) ? ['R', '2R'] : athematic && mood === 'I' && voiceWord === 'act' && form && kAorist(form) ? ['A', '2A'] : [tense];
    const voices = tenses.flatMap((t) => voicesOf(voiceWord, t, lemma).map((voice) => `${t}${voice}`));
    const tail = rest.filter((t) => !Object.hasOwn(MOODS, t) && !VOICES.has(t));
    if (moodWord === 'part') {
      const d = declined(tail);
      return d ? done(voices.flatMap((voice) => ordered(d).map((x) => `V-${voice}P-${x}`)), 'too many readings') : 'a participle with no case, number and gender the table knows';
    }
    if (moodWord === 'inf') return tail.length === 0 ? done(voices.map((voice) => `V-${voice}N`), 'too many readings') : 'an infinitive with more than a tense and voice';
    const [person, number] = tail;
    const p = PERSONS[person ?? ''];
    const n = NUMBERS[number ?? ''];
    if (tail.length !== 2 || !p || !n) return 'the dual or no person and number';
    if (tense === 'I' && mood !== 'I') return 'an imperfect that is not indicative';
    const finite = (m: string, vs: readonly string[], person = p): string[] => vs.map((voice) => `V-${voice}${m}-${person}${n}`);
    const codes = finite(mood, voices);
    // Morpheus prints some forms in one tense and mood only, and TAGNT has them in another too (story mw-u2w5klk.287):
    if (tense === 'F' && mood === 'I' && voiceWord === 'mid' && p === '2' && n === 'S' && !/μαι$/.test(lemma) && form && /ει$/u.test(bareForm(form))) {
      // the middle 2nd singular in -ει is the active 3rd singular: πνεύσει (Ps 147:7) is printed as the middle only
      codes.push(...finite('I', ['FA'], '3'));
    }
    if (tense === 'P' && mood === 'S' && contractSubjunctiveIsIndicative(classes, voiceWord, p, n)) {
      // an α-verb's present subjunctive is its indicative (ἐφορᾷ, τιμῶμεν), and so, in the singular of the 2nd and 3rd person, an ο-verb's (δηλοῖς, δηλοῖ); Morpheus prints the indicative as epic only
      codes.push(...finite('I', voices));
    }
    return done(codes, 'too many readings');
  }

  if (raw.pos !== 'N') return 'not a noun, verb or participle';
  if (classes.some((c) => PRONOUN_CLASSES.has(c))) return 'a pronoun';
  if (flags.includes('indeclform')) {
    const kind = classes.at(-1) ?? '';
    if (kind === 'article') {
      const d = declined(tokens);
      return d ? done(ordered(d).map((x) => `T-${x}`), 'too many readings') : 'an article with no case, number and gender the table knows';
    }
    const codes = INDECLINABLE[kind];
    if (codes && tokens.length === 0) return done([...codes], 'too many readings');
    if (codes) return 'an indeclinable with features';
    if (kind === 'numeral') return 'a numeral';
    if (PRONOUN_CLASSES.has(kind)) return 'a pronoun';
    // `indeclform` on an irregular noun's table (irreg_decl3: δόρατι, κυνός) says only that the form is listed by itself: its case, number and gender are a noun's
    const listed = declined(tokens);
    if (!(IRREGULAR_TABLES.has(kind) && listed)) return `an indeclinable of the class ${kind || 'none'}`;
    return done(ordered(listed).map((x) => `${ADJECTIVE_TABLES.has(kind) ? 'A' : 'N'}-${x}`), 'too many readings');
  }
  if (flags.length && !flags.every((f) => NOUN_FLAGS.has(f))) return flags.some((f) => f === 'irreg_comp' || f === 'irreg_superl') ? 'a comparative or superlative' : `a noun flag: ${flags.find((f) => !NOUN_FLAGS.has(f))}`;
  const d = declined(tokens);
  if (!d) return tokens.includes('comp') || tokens.includes('superl') ? 'a comparative or superlative' : tokens.includes('dual') ? 'the dual' : tokens.includes('adverbial') ? 'an adverb made from an adjective' : 'no case, number and gender the table knows';
  const adjective = classes.some((c) => ADJECTIVE_TABLES.has(c));
  return done(ordered(d).map((x) => `${adjective ? 'A' : 'N'}-${x}`), 'too many readings');
}

/** What Morpheus knows of a form: the readings it maps (once each, in order) and how many it could not. */
export interface MorpheusForm {
  analyses: Mapped[];
  unmapped: number;
}

const byText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** A cruncher entry as a form's readings. An `E` segment is Morpheus's English gloss of the `N` beside it, not another reading, and is left out. */
export function formOf(entry: CrunchEntry): MorpheusForm {
  const form = fromBeta(entry.input);
  const seen = new Map<string, Mapped>();
  let unmapped = 0;
  for (const raw of entry.raws) {
    if (raw.pos === 'E') continue;
    const mapped = mapAnalysis(raw, form);
    if (!mapped) unmapped++;
    for (const m of mapped ?? []) seen.set(`${m.lemma}/${m.code}`, m);
  }
  return { analyses: [...seen.values()].sort((a, b) => byText(a.lemma, b.lemma) || byText(a.code, b.code)), unmapped };
}

// -------------------------------------------------------------------------------------------------------------------------------- the cache

/** A book's cache: form (morpheusKey) to what Morpheus knows of it. */
export type MorpheusCache = Map<string, MorpheusForm>;

export const CACHE_HEADER = ['form', 'analyses'];

/**
 * Which mapping made a cache file. The cache holds the mapped readings, not Morpheus's own output, so a change to the mapping leaves every file made before it with
 * the old readings (a perfect `unmapped`): raise this when mapAnalysis changes what it returns for a form, and `ensureCache` asks the forms again (`npm run lxx:morpheus-check -- --all` rebuilds every host's stale cache; run it on each host after the landing, then `npm run lxx:align`, whose book reports record the mapping). 1 is every file made
 * before the marker existed; 2 maps the perfects (story mw-u2w5klk.32); 3 maps an athematic aorist, a future middle in -ει also as the active, and an α-verb's present subjunctive also as the indicative (story mw-u2w5klk.287); 4 maps the aorist passive imperative second plural in -θητε, which Morpheus prints as an unaugmented Ionic indicative (story mw-u2w5klk.405); 5 names ἐπέχω and the perfect of καταλείπω, ἐκλείπω and ὑπολείπω as the dictionary does, where Morpheus prints ἐπώχατο and κατά-λίπτομαι (story mw-u2w5klk.477); 6 names the verbs Morpheus lists by a later principal part (ἀφεστήξω is ἀφίστημι), a made-up verb or a hyphenated compound TBESG has none of (κατά-λιπάω is καταλείπω) as the dictionary does, or leaves the reading out (story mw-u2w5klk.494). 7 leaves the unaugmented -θητε reading out where its verb does not begin as the form does (ἐφορεύω for ἐπορεύθητε, story mw-u2w5klk.436). 8 leaves out ἐπαραρίσκω, a verb Morpheus offers beside ἐπαίρω for every aorist passive of it, which the two-letter guard of 7 keeps (story mw-u2w5klk.517). 9 leaves out κριθάω, "to be barley-fed", a verb Morpheus offers beside κρίνω for κρίθητε and the other passive and future forms of κρίνω, which no Septuagint form wants (story mw-u2w5klk.541). 10 maps a contracted adjective in -εος (χρυσοῦς, ἀργυροῦς, χαλκοῦς: table `eos_eh_eon`) as an adjective, A-, where 9 gave it a noun's N- (story mw-u2w5klk.712). 11 does the same for the verbal adjectives (tables `verb_adj1`, `verb_adj2`) and the u-stem adjectives (`us_u`), which 10 still gave N- (story mw-u2w5klk.721). 12 names the perfect of ἀπό-σχάω as ἀπέχω's (ἀπεσχήμεθα; its other tenses stay left out) and every -πίτνω verb (ἐμπίτνω, ἐκπίτνω, συμπίτνω) as the -πίπτω the dictionary has (story mw-u2w5klk.775).
 */
export const MAPPING_VERSION = 12;
const MARKER = /^# mapping (\d+)$/m;

/** The file's text: tab-separated, a header row, a line `# mapping N`, one row a form in order, `lemma/code` readings joined by ` | ` and one `unmapped` for each reading left out. */
export function cacheText(cache: ReadonlyMap<string, MorpheusForm>, mapping: number = MAPPING_VERSION): string {
  const rows = [...cache].sort(([a], [b]) => byText(a, b)).map(([form, f]) => [form, [...f.analyses.map((m) => `${m.lemma}/${m.code}`), ...Array<string>(f.unmapped).fill('unmapped')].join(' | ')]);
  return [CACHE_HEADER.join('\t'), `# mapping ${mapping}`, ...rows.map((r) => r.join('\t'))].join('\n') + '\n';
}

/** Whether a cache file's text was made by the mapping as it is now. */
export const cacheIsCurrent = (text: string, mapping: number = MAPPING_VERSION): boolean => cacheMapping(text) === mapping;

/**
 * Where a book's cache is: `<dir>/m<mapping>/<book>.tsv` (story mw-u2w5klk.495). A cache is kept per mapping, so a story that raises MAPPING_VERSION and rebuilds writes into its own directory and never
 * under the files the host's other checkouts read (each reads the directory of its own MAPPING_VERSION). This is the one path function: every reader and writer of a cache file goes through it.
 */
export const morpheusCacheFile = (dir: string, book: string, mapping: number = MAPPING_VERSION): string => join(dir, `m${mapping}`, `${book.toLowerCase()}.tsv`);

export function parseCache(text: string): MorpheusCache {
  const cache: MorpheusCache = new Map();
  for (const line of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) continue;
    const [form, readings = ''] = line.split('\t');
    if (form === CACHE_HEADER[0]) continue;
    const analyses: Mapped[] = [];
    let unmapped = 0;
    for (const r of readings.split(' | ').filter(Boolean)) {
      if (r === 'unmapped') unmapped++;
      else {
        const at = r.lastIndexOf('/');
        const printed = r.slice(0, at).normalize('NFC');
        analyses.push({ lemma: dictionaryLemma(MORPHEUS_PLURAL_LEMMAS.get(printed) ?? printed), code: r.slice(at + 1) });
      }
    }
    cache.set(form.normalize('NFC'), { analyses, unmapped });
  }
  return cache;
}

/** The command that builds a book's cache, as it is run on the Laptop (Docker is in its docker group). */
export const morpheusBuildCommand = (book: string): string => `sg docker -c 'npm run lxx:derive -- --book ${book.toLowerCase()}'`;

/**
 * The one warning line for a book run with no cache in `dir` (data/lxx/morpheus), or undefined when there is one: a command that goes on without it counts guesses and
 * no-candidate words as a host without Morpheus does (mw-u2w5klk.268, .271), so the chapter bar's guess share reads high.
 */
export function noMorpheusWarning(dir: string, book: string, mapping: number = MAPPING_VERSION): string | undefined {
  const file = morpheusCacheFile(dir, book, mapping);
  if (existsSync(file)) return undefined;
  return `warning: no Morpheus cache for ${book} (${file}): counts and candidates are those of a host without it. Build it: ${morpheusBuildCommand(book)}`;
}

/** The mapping a cache file's text was made by (1 where it has no `# mapping N` line: made before the marker). */
export const cacheMapping = (text: string): number => Number(MARKER.exec(text)?.[1] ?? 1);

/** The mapping of a book's cache under `dir` (data/lxx/morpheus, the directory of `mapping`); undefined when the book has none. */
export function readCacheMapping(dir: string, book: string, mapping: number = MAPPING_VERSION): number | undefined {
  const file = morpheusCacheFile(dir, book, mapping);
  return existsSync(file) ? cacheMapping(readFileSync(file, 'utf8')) : undefined;
}

/**
 * A generated doc that depends on what a book's Morpheus cache holds records the mapping that cache was made by, in one line (mw-u2w5klk.437): a landing that raises MAPPING_VERSION changes the readings
 * a stale cache offers, so a doc written from one mapping is not judged on a host whose cache is another's. `none` where the book had no cache.
 */
export const MAPPING_LINE = /^Morpheus mapping: (.*)\.$/m;
export const mappingWord = (mapping: number | undefined): string => (mapping === undefined ? 'none' : String(mapping));
export const mappingLine = (mapping: number | undefined): string => `Morpheus mapping: ${mappingWord(mapping)}.`;
/** The mapping a doc's text records (`none` or a number), or undefined where it records none. */
export const recordedMapping = (text: string): string | undefined => MAPPING_LINE.exec(text)?.[1];

/** Throws, naming both and `--force`, when the text records a newer mapping than this run's cache has: a host whose cache is stale (lxx:morpheus-check --all rebuilds it) must not write the doc back to the older readings. */
export function refuseOlderMapping(doc: string, text: string, mapping: number | undefined, force: boolean): void {
  const recorded = Number(recordedMapping(text));
  if (force || mapping === undefined || !Number.isInteger(recorded) || recorded <= mapping) return;
  throw new Error(
    `${doc} was written from a Morpheus cache of mapping ${recorded}; this host's cache is mapping ${mapping}, so it is left as it was. ` +
      `Rebuild the cache (\`npm run lxx:morpheus-check -- --all\`, on a host with Docker) and run again; \`--force\` writes it anyway.`,
  );
}

/** The cache of a book under `dir` (data/lxx/morpheus, the directory of `mapping`, this one's by default); undefined when the book has none. */
export function readMorpheusCache(dir: string, book: string, mapping: number = MAPPING_VERSION): MorpheusCache | undefined {
  const file = morpheusCacheFile(dir, book, mapping);
  return existsSync(file) ? parseCache(readFileSync(file, 'utf8')) : undefined;
}

/**
 * Moves each flat `<dir>/<book>.tsv` (the layout before story mw-u2w5klk.495) into the directory of the mapping its own `# mapping N` line names (1 with none), unless that directory has the book already.
 * Returns one `from -> to` line a file moved. Run by `lxx:morpheus-check --all`; no reader looks at a flat file.
 */
export function migrateFlatCaches(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const moved: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.tsv')) continue;
    const from = join(dir, entry.name);
    const mapping = cacheMapping(readFileSync(from, 'utf8'));
    const to = morpheusCacheFile(dir, entry.name.replace(/\.tsv$/, ''), mapping);
    if (existsSync(to)) continue;
    mkdirSync(dirname(to), { recursive: true });
    renameSync(from, to);
    moved.push(`${entry.name} -> m${mapping}/${entry.name}`);
  }
  return moved;
}

/** The `m<N>` directories under `dir` that none of `keep` names, removed; returns their names, in order. Anything else under `dir` is left. */
export function pruneCaches(dir: string, keep: readonly number[]): string[] {
  if (!existsSync(dir)) return [];
  const gone = readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && /^m\d+$/.test(e.name) && !keep.includes(Number(e.name.slice(1))))
    .map((e) => e.name)
    .sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
  for (const name of gone) rmSync(join(dir, name), { recursive: true, force: true });
  return gone;
}

/** The MAPPING_VERSION of each checkout `git worktree list --porcelain` names (`porcelain` is its output), read from the checkout's scripts/lxx/morpheus.ts; a checkout that has none is left out. */
export function checkoutMappings(porcelain: string): number[] {
  const found = new Set<number>();
  for (const line of porcelain.split('\n')) {
    if (!line.startsWith('worktree ')) continue;
    const file = join(line.slice('worktree '.length).trim(), 'scripts', 'lxx', 'morpheus.ts');
    const m = existsSync(file) ? /^export const MAPPING_VERSION = (\d+);/m.exec(readFileSync(file, 'utf8')) : null;
    if (m) found.add(Number(m[1]));
  }
  return [...found];
}

/**
 * A generated doc that depends on which books have a Morpheus cache (the chapter bar reads a book's guess share high without one) records the books it was derived without, in one line, and a run on a
 * host whose list is another refuses to rewrite it (mw-u2w5klk.349.24 for docs/lxx-align.md, .52 for docs/lxx-report.md); `--force` writes it anyway.
 */
export const MORPHEUS_LINE = /^Derived without a Morpheus cache: (.*)\.$/m;
export const withoutList = (without: readonly string[]): string => (without.length > 0 ? [...without].sort().join(', ') : 'none');
export const morpheusLine = (without: readonly string[]): string => `Derived without a Morpheus cache: ${withoutList(without)}.`;
/** The list a doc's text (the part between its markers) records, or undefined where it records none. */
export const recordedWithout = (text: string): string | undefined => MORPHEUS_LINE.exec(text)?.[1];

/**
 * Throws, naming both lists and `--force`, when the text between a doc's markers records another list of books without a cache than this run's; does nothing without `without`, with `force`, or with no record.
 * With `allowMore` (lxx:report, mw-u2w5klk.401) a run whose books without a cache are all among the recorded ones is not another list in the sense that matters: the host has the caches the last writer lacked, so it writes.
 */
export function refuseOtherCaches(doc: string, between: string, without: readonly string[] | undefined, force: boolean, allowMore = false): void {
  const recorded = recordedWithout(between);
  if (!without || force || recorded === undefined || recorded === withoutList(without)) return;
  if (allowMore && without.every((book) => recorded.split(', ').includes(book))) return;
  throw new Error(
    `${doc} was written from books derived without a Morpheus cache: ${recorded}; this run was without a cache for: ${withoutList(without)}. ` +
      `The chapters that ship, and so the report, differ with the caches, so it is left as it was. Run \`npm run lxx:link\` (the Laptop's caches) and again; \`--force\` writes it anyway.`,
  );
}

// -------------------------------------------------------------------------------------------------------------------------------- running it

/** Morpheus as the step runs it. */
export interface MorpheusEngine {
  /** why it cannot run here, or undefined when it can */
  unavailable(): string | undefined;
  /** cruncher's output for these beta-code forms, one to a line */
  crunch(betaForms: readonly string[]): string;
}

export interface DockerOptions {
  /** the docker command; default 'docker', looked up in PATH */
  command?: string;
  image?: string;
}

/** Morpheus from its Docker image: `docker run --rm -i -e MORPHLIB=stemlib <image> bin/cruncher -S`, the forms on its standard input. */
export function dockerEngine(options: DockerOptions = {}): MorpheusEngine {
  const command = options.command ?? 'docker';
  const image = options.image ?? process.env.LAMPAS_MORPHEUS_IMAGE ?? MORPHEUS.image;
  return {
    unavailable() {
      const probe = spawnSync(command, ['image', 'inspect', image], { encoding: 'utf8' });
      if (probe.error) return `${command} is not in PATH (Morpheus runs from its Docker image)`;
      if (probe.status !== 0) {
        const why = (probe.stderr ?? '').trim().split('\n')[0];
        return `the image ${image} is not there${why ? ` (${why})` : ''}; build it once with: ${MORPHEUS.build}`;
      }
      return undefined;
    },
    crunch(betaForms) {
      const run = spawnSync(command, ['run', '--rm', '-i', '-e', 'MORPHLIB=stemlib', image, 'bin/cruncher', '-S'], {
        input: betaForms.join('\n') + '\n',
        encoding: 'utf8',
        maxBuffer: 1 << 28,
      });
      if (run.error || run.status !== 0) throw new Error(`Morpheus failed: ${run.error?.message ?? (run.stderr ?? '').trim()}`);
      return run.stdout;
    },
  };
}

/** What a run says once however many books it runs. */
export interface MorpheusState {
  said: boolean;
}

/**
 * The cache of `book` under `dir` (morpheusCacheFile: the directory of `mapping`, so a build at another mapping never rewrites this one's files) with the forms it lacks asked of Morpheus and added (the file is rewritten only when something was added). When Morpheus cannot run and
 * there are forms to ask, the step says so once (`state`) and the cache is what it was. A form with a character beta code cannot write is not asked.
 */
export function ensureCache(engine: MorpheusEngine, dir: string, book: string, forms: readonly string[], log: (line: string) => void, state: MorpheusState, mapping: number = MAPPING_VERSION): MorpheusCache {
  const file = morpheusCacheFile(dir, book, mapping);
  const text = existsSync(file) ? readFileSync(file, 'utf8') : undefined;
  const found = text === undefined ? new Map<string, MorpheusForm>() : parseCache(text);
  // a file made by an earlier mapping is read as it is while Morpheus cannot run, and asked again whole once it can
  const stale = text !== undefined && !cacheIsCurrent(text, mapping);
  const cache = stale ? new Map<string, MorpheusForm>() : found;
  const asked = [...new Set(forms.map((f) => f.normalize('NFC')))].filter((f) => !cache.has(f));
  const sent = asked.flatMap((form) => {
    const beta = toBeta(form);
    return beta ? [[form, beta] as const] : [];
  });
  if (sent.length === 0) return found;
  const why = engine.unavailable();
  if (why) {
    if (!state.said) log(`Morpheus skipped: ${why}`);
    state.said = true;
    return found;
  }
  const entries = parseCruncher(engine.crunch(sent.map(([, beta]) => beta)), sent.map(([, beta]) => beta));
  sent.forEach(([form], i) => cache.set(form, formOf(entries[i])));
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, cacheText(cache, mapping));
  return cache;
}
