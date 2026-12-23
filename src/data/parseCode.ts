// Robinson's RP (Robinson-Pierpont) parsing codes in plain words: 'V-PAP-DPM' is
// 'verb, present active participle, dative plural masculine'. A code this does not know throws, so a
// new source release that adds one fails the data build instead of shipping a guess. A Hebrew word's parsing is decoded by the data build into the chapter's own
// parse map (docs/data.md), so only the way the word sheet cuts it (parseSegments) knows the language.
import type { SourceLanguage } from './chapter';
import { HEBREW_TERMS } from './grammar/hebrew/terms';

const WORDS: Record<string, string> = {
  PREP: 'preposition',
  CONJ: 'conjunction',
  PRT: 'particle',
  ADV: 'adverb',
  COND: 'conditional',
  INJ: 'interjection',
  ARAM: 'Aramaic word',
  HEB: 'Hebrew word',
};

const PRONOUNS: Record<string, string> = {
  P: 'personal pronoun',
  R: 'relative pronoun',
  C: 'reciprocal pronoun',
  D: 'demonstrative pronoun',
  K: 'correlative pronoun',
  I: 'interrogative pronoun',
  X: 'indefinite pronoun',
  Q: 'correlative or interrogative pronoun',
  F: 'reflexive pronoun',
  S: 'possessive pronoun',
};

const SUFFIXES: Record<string, string> = {
  ATT: 'Attic form',
  C: 'comparative',
  S: 'superlative',
  N: 'negative',
  I: 'interrogative',
  K: 'crasis',
  M: 'middle significance',
  P: 'poetic',
  // TAGNT's INJ-HEB, its parsing of Ἀμήν (mw-u2w5klk.349.435): the same words the New Testament's bare HEB is shown by.
  HEB: 'Hebrew word',
};

const CASES: Record<string, string> = { N: 'nominative', G: 'genitive', D: 'dative', A: 'accusative', V: 'vocative' };
const NUMBERS: Record<string, string> = { S: 'singular', P: 'plural' };
const GENDERS: Record<string, string> = { M: 'masculine', F: 'feminine', N: 'neuter' };
const PERSONS: Record<string, string> = { '1': '1st person', '2': '2nd person', '3': '3rd person' };

const TENSES: Record<string, string> = {
  P: 'present',
  I: 'imperfect',
  F: 'future',
  A: 'aorist',
  R: 'perfect',
  L: 'pluperfect',
};
const VOICES: Record<string, string> = {
  A: 'active',
  M: 'middle',
  P: 'passive',
  E: 'middle or passive',
  D: 'middle deponent',
  O: 'passive deponent',
  N: 'middle or passive deponent',
  Q: 'impersonal active',
  X: 'no voice',
};
const MOODS: Record<string, string> = {
  I: 'indicative',
  M: 'imperative',
  S: 'subjunctive',
  O: 'optative',
  N: 'infinitive',
  P: 'participle',
  R: 'imperative-sense participle',
};

const bad = (code: string): never => {
  throw new Error(`Unknown parsing code: ${JSON.stringify(code)}`);
};

// Case, number and (when the code has one) gender: 'DPM' -> 'dative plural masculine'.
function caseNumberGender(code: string, text: string): string {
  const m = /^([NGDAV])([SP])([MFN])?$/.exec(text);
  if (!m) return bad(code);
  return [CASES[m[1]], NUMBERS[m[2]], m[3] ? GENDERS[m[3]] : ''].filter(Boolean).join(' ');
}

function verb(code: string, parts: string[]): string {
  const m = /^(2?)([PIFARL])([AMPEDONQX])([IMSONPR])$/.exec(parts[1] ?? '');
  if (!m) return bad(code);
  const [, second, tense, voice, mood] = m;
  const out = ['verb', `${second ? 'second ' : ''}${TENSES[tense]} ${VOICES[voice]} ${MOODS[mood]}`];
  let next = 2;
  if (mood === 'P' || mood === 'R') {
    out.push(caseNumberGender(code, parts[next++] ?? ''));
  } else if (mood !== 'N') {
    const pn = /^([123])([SP])$/.exec(parts[next++] ?? '');
    if (!pn) return bad(code);
    out.push(`${PERSONS[pn[1]]} ${NUMBERS[pn[2]]}`);
  }
  return [...out, ...suffixes(code, parts.slice(next))].join(', ');
}

function suffixes(code: string, rest: string[]): string[] {
  return rest.map((s) => SUFFIXES[s] ?? bad(code));
}

function pronoun(code: string, kind: string, parts: string[]): string {
  const label = PRONOUNS[kind];
  const form = parts[1] ?? '';
  let detail: string;
  if (kind === 'S') {
    // possessor's person and number, then the case, number and gender of the thing possessed
    const m = /^([123])([SP])(.+)$/.exec(form);
    if (!m) return bad(code);
    detail = `${PERSONS[m[1]]} ${NUMBERS[m[2]]} possessor, ${caseNumberGender(code, m[3])}`;
  } else if (kind === 'P' || kind === 'F') {
    const m = /^([123])(.+)$/.exec(form);
    detail = m ? `${PERSONS[m[1]]} ${caseNumberGender(code, m[2])}` : caseNumberGender(code, form);
  } else {
    detail = caseNumberGender(code, form);
  }
  return [label, detail, ...suffixes(code, parts.slice(2))].join(', ');
}

// TAGNT writes a crasis or a joined particle as two words, 'G1473=P-1NS + G2532=CONJ' (κἀγώ, 'and I'), and the layer-1 index keeps the parsing of the first with only the Strong's
// number of the other ('P-1NS + G2532', tagnt.ts readTagnt; mw-u2w5klk.272). The joined word is put in words by what TAGNT calls it; a number not here is refused, as an unknown code is.
const JOINED: Record<string, string> = {
  G0826: 'to see',
  G1437: 'if',
  G1537: 'out of',
  G1563: 'there',
  G1564: 'from there',
  G1565: 'that',
  G2089: 'still',
  G2532: 'and',
  G2955: 'to stoop',
  G3029: 'greatly',
  G3461: 'myriad',
  G3638: 'eight',
  G4007: 'fully',
  G4155: 'to choke',
  G4218: 'when',
  G4225: 'somewhere',
  G4452: 'somehow',
  G4521: 'Sabbath',
  G5064: 'four',
  G5101: 'who or what',
  G5104: 'yet',
  G4057: 'more abundantly',
};

const JOIN = ' + ';

/** A parsing of two parts joined by ' + ' as the form's own parsing and the word joined to it, or undefined for a code with no ' + '. */
function joined(code: string): { first: string; word: string } | undefined {
  const at = code.indexOf(JOIN);
  if (at < 0) return undefined;
  const number = code.slice(at + JOIN.length);
  const word = JOINED[number];
  if (!word) return bad(code);
  return { first: code.slice(0, at), word };
}

export function decodeParse(code: string): string {
  const two = joined(code);
  if (two) return `${decodeParse(two.first)}, joined to "${two.word}"`;
  const parts = code.split('-');
  const head = parts[0];
  if (WORDS[head]) {
    return [WORDS[head], ...suffixes(code, parts.slice(1))].join(', ');
  }
  switch (head) {
    case 'V':
      return verb(code, parts);
    case 'N': {
      const special: Record<string, string> = { LI: 'letter, indeclinable', OI: 'indeclinable', PRI: 'proper name, indeclinable' };
      if (special[parts[1]]) return `noun, ${special[parts[1]]}`;
      return ['noun', caseNumberGender(code, parts[1] ?? ''), ...suffixes(code, parts.slice(2))].join(', ');
    }
    case 'A':
      if (parts[1] === 'NUI') return 'adjective, numeral, indeclinable';
      return ['adjective', caseNumberGender(code, parts[1] ?? ''), ...suffixes(code, parts.slice(2))].join(', ');
    case 'T':
      return ['article', caseNumberGender(code, parts[1] ?? ''), ...suffixes(code, parts.slice(2))].join(', ');
    default:
      if (PRONOUNS[head]) return pronoun(code, head, parts);
      return bad(code);
  }
}

// ---- The same codes as features, for the Parsing drill (mw-5r3p30.31) ----
// decodeParse above writes a code as one sentence; splitParse names each thing the code says, so a drill can ask
// them one at a time. tests/unit/drill.test.ts holds the two in agreement over every code of the New Testament.

export type ParseFeatureId = 'tense' | 'voice' | 'mood' | 'person' | 'case' | 'number' | 'gender';

/** One thing a code says: 'tense' is 'present'. `choices` are the values a drill offers for it (always including `value`). */
export interface ParseFeature {
  id: ParseFeatureId;
  value: string;
  choices: string[];
}

export interface SplitParse {
  /** 'verb', 'noun', 'adjective', 'article', 'pronoun' (of any kind), 'preposition' ... */
  pos: string;
  /** In the order a drill asks them; none for a word that is only its part of speech. */
  features: ParseFeature[];
}

/** The parts of speech a drill offers (a code's own, when it is another such as 'conditional', is added to them). */
export const PARTS_OF_SPEECH = ['verb', 'noun', 'adjective', 'article', 'pronoun', 'preposition', 'conjunction', 'particle', 'adverb'];

const valuesOf = (table: Record<string, string>, keys: string): string[] => [...keys].map((k) => table[k]);
const CHOICES: Record<ParseFeatureId, string[]> = {
  tense: valuesOf(TENSES, 'PIFARL'),
  // The rarer voices and moods are offered only when the code has one of them.
  voice: valuesOf(VOICES, 'AMPE'),
  mood: valuesOf(MOODS, 'IMSONP'),
  person: valuesOf(PERSONS, '123'),
  case: valuesOf(CASES, 'NGDAV'),
  number: valuesOf(NUMBERS, 'SP'),
  gender: valuesOf(GENDERS, 'MFN'),
};

function feature(id: ParseFeatureId, value: string): ParseFeature {
  const choices = CHOICES[id];
  return { id, value, choices: choices.includes(value) ? choices : [...choices, value] };
}

function nominalFeatures(code: string, text: string): ParseFeature[] {
  const m = /^([NGDAV])([SP])([MFN])?$/.exec(text);
  if (!m) return bad(code);
  return [feature('case', CASES[m[1]]), feature('number', NUMBERS[m[2]]), ...(m[3] ? [feature('gender', GENDERS[m[3]])] : [])];
}

function verbFeatures(code: string, parts: string[]): ParseFeature[] {
  const m = /^(2?)([PIFARL])([AMPEDONQX])([IMSONPR])$/.exec(parts[1] ?? '');
  if (!m) return bad(code);
  const [, , tense, voice, mood] = m;
  const out = [feature('tense', TENSES[tense]), feature('voice', VOICES[voice]), feature('mood', MOODS[mood])];
  let next = 2;
  if (mood === 'P' || mood === 'R') {
    out.push(...nominalFeatures(code, parts[next++] ?? ''));
  } else if (mood !== 'N') {
    const pn = /^([123])([SP])$/.exec(parts[next++] ?? '');
    if (!pn) return bad(code);
    out.push(feature('person', PERSONS[pn[1]]), feature('number', NUMBERS[pn[2]]));
  }
  suffixes(code, parts.slice(next));
  return out;
}

function pronounFeatures(code: string, kind: string, parts: string[]): ParseFeature[] {
  const form = parts[1] ?? '';
  suffixes(code, parts.slice(2));
  if (kind === 'S') {
    // the possessor's person and number are left to the full parsing; the drill asks the thing possessed
    const m = /^([123])([SP])(.+)$/.exec(form);
    if (!m) return bad(code);
    return nominalFeatures(code, m[3]);
  }
  const m = kind === 'P' || kind === 'F' ? /^([123])(.+)$/.exec(form) : null;
  if (!m) return nominalFeatures(code, form);
  const [caseFeature, ...rest] = nominalFeatures(code, m[2]);
  return [caseFeature, feature('person', PERSONS[m[1]]), ...rest];
}

export function splitParse(code: string): SplitParse {
  // a parsing of two parts is asked by its first, the word joined to it is not a thing to parse
  const two = joined(code);
  if (two) return splitParse(two.first);
  const parts = code.split('-');
  const head = parts[0];
  if (WORDS[head]) {
    suffixes(code, parts.slice(1));
    return { pos: WORDS[head], features: [] };
  }
  switch (head) {
    case 'V':
      return { pos: 'verb', features: verbFeatures(code, parts) };
    case 'N': {
      if (['LI', 'OI', 'PRI'].includes(parts[1])) return { pos: 'noun', features: [] };
      suffixes(code, parts.slice(2));
      return { pos: 'noun', features: nominalFeatures(code, parts[1] ?? '') };
    }
    case 'A':
      if (parts[1] === 'NUI') return { pos: 'adjective', features: [] };
      suffixes(code, parts.slice(2));
      return { pos: 'adjective', features: nominalFeatures(code, parts[1] ?? '') };
    case 'T':
      suffixes(code, parts.slice(2));
      return { pos: 'article', features: nominalFeatures(code, parts[1] ?? '') };
    default:
      if (PRONOUNS[head]) return { pos: 'pronoun', features: pronounFeatures(code, head, parts) };
      return bad(code);
  }
}

// ---- The words decodeParse writes, as a list (mw-5r3p30.35) ----
// Every grammar word a parsing can show is a term the word sheet links to its Grammar sheet. The list is built from the tables above
// (and the few words decodeParse writes itself), so a term added to a table is a term the Grammar sheet must explain: a test fails
// until src/data/grammar-concepts.ts has it.

const VALUES = (table: Record<string, string>): string[] => Object.values(table);

/** Words decodeParse writes that are in no table: the parts of speech it names itself, 'second' (second aorist ...), and the
 * rest of the special noun and adjective codes. */
const OWN_TERMS = ['verb', 'noun', 'adjective', 'article', 'second', 'letter', 'indeclinable', 'proper name', 'numeral', 'possessor'];

/** Every grammar term decodeParse can write, once each. */
export const GRAMMAR_TERMS: readonly string[] = [
  ...new Set([
    ...OWN_TERMS,
    ...VALUES(WORDS),
    ...VALUES(PRONOUNS),
    ...VALUES(SUFFIXES),
    ...VALUES(CASES),
    ...VALUES(NUMBERS),
    ...VALUES(GENDERS),
    ...VALUES(PERSONS),
    ...VALUES(TENSES),
    ...VALUES(VOICES),
    ...VALUES(MOODS),
  ]),
];

/** A stretch of a decoded parsing: a grammar term, or the text between terms (', ' and spaces). */
export interface ParseSegment {
  text: string;
  /** the term, when this stretch is one */
  term?: string;
}

const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// The longest term first, so 'middle or passive deponent' is one term and not 'middle' and 'passive deponent'.
const patternOf = (terms: readonly string[]): RegExp =>
  new RegExp(`(?<![A-Za-z0-9])(${[...terms].sort((a, b) => b.length - a.length).map(escape).join('|')})(?![A-Za-z0-9])`, 'g');
const TERM_PATTERN = patternOf(GRAMMAR_TERMS);
// The longest first here too: 'Infinitive construct' is one term and not 'Infinitive' and 'construct', 'Conjunctive waw' not 'Conjunctive' and 'waw'.
const HEBREW_TERM_PATTERN = patternOf(HEBREW_TERMS);

/** A decoded parsing cut at the terms `pattern` finds, with the text between them. */
function cutAt(decoded: string, pattern: RegExp): ParseSegment[] {
  const out: ParseSegment[] = [];
  let at = 0;
  for (const m of decoded.matchAll(pattern)) {
    if (m.index > at) out.push({ text: decoded.slice(at, m.index) });
    out.push({ text: m[0], term: m[0] });
    at = m.index + m[0].length;
  }
  if (at < decoded.length) out.push({ text: decoded.slice(at) });
  return out;
}

/** A decoded parsing ('verb, present active indicative, 3rd person singular') cut into its terms and the text between them; the
 * segments' texts joined are the parsing itself. A Hebrew word's parsing (`language` 'hbo') is cut at the Hebrew table's terms (hebrewParseSegments), each a link to the Grammar sheet. */
export function parseSegments(decoded: string, language: SourceLanguage = 'grc'): ParseSegment[] {
  // A Hebrew parsing arrives decoded in the chapter's own parse map ('Verb - Qal - Perfect - third person masculine singular'); its terms are the Hebrew table's (hebrew/terms.ts)
  if (language === 'hbo') return hebrewParseSegments(decoded);
  return cutAt(decoded, TERM_PATTERN);
}

/** A Hebrew parsing as the chapter's parse map has it ('Conjunctive waw | Verb - Qal - Consecutive imperfect - third person masculine singular') cut into its terms
 * (hebrew/terms.ts, ladderFor('hbo').terms) and the text between them, as a Greek parsing is: each term belongs to one idea of the Hebrew ladder. */
export const hebrewParseSegments = (decoded: string): ParseSegment[] => cutAt(decoded, HEBREW_TERM_PATTERN);
