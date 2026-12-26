// scripts/lxx/parser.ts — layer 2 of the Septuagint derivation, the paradigm parser (docs/lxx-derivation.md, 'Layer 2'; the probe's layer 2, moved).
// It learns ending rules from TAGNT's own (form, lemma, parsing) triples: each New Testament form is matched against its lemma, after the augment,
// a reduplication or a compound's prefix is undone (ἐπεφέρετο is read as ἐπι-φερ-ετο beside ἐπιφέρω), and what is left over on each side is a rule
// ('-ετο for the lemma's -ω is V-IPI-3S'). A form the New Testament lacks is parsed by the same rules backwards, proposing only lemmas TBESG has, with a
// parsing that fits the lemma (scripts/lxx/tbesg.ts). When no rule fits, analogy: a New Testament form of the same stem with another ending
// (Γενηθήτωσαν beside γενηθήτω) gives its lemma, and the ending pair, as other lemmas show it, gives the parsing.
// Everything is compared on bareOf's letters (no accents or breathings, lower case, final sigma as sigma).
import { bareOf, keyOf } from './swete';
import { fits, posKey, type Lexicon, type TbesgName } from './tbesg';
import { inNa28, type Analysis, type TagntRow } from './tagnt';

/**
 * The verbs TAGNT and TBESG lemmatise under an active -ω that the New Testament has only in the middle or passive (a middle deponent): πορεύω (G4198, 153 words
 * of TAGNT, TBESG's headword too) is πορεύομαι in every dictionary, and so are its compounds that TAGNT lemmatises so (παραπορεύομαι, συμπορεύομαι, προσπορεύομαι and
 * ἐπιπορεύομαι it already writes with the ending the verb has). Story mw-u2w5klk.372: the Septuagint's ἐπορεύθημεν
 * (Jos.24:17#25) was listed under πορεύω. Other -εύω verbs (πιστεύω, βασιλεύω) have an active voice and stay as they are.
 */
export const DEPONENT_LEMMAS: ReadonlyMap<string, string> = new Map(
  ['πορεύω', 'ἐκπορεύω', 'εἰσπορεύω', 'διαπορεύω', 'προπορεύω'].map((l) => [l.normalize('NFC'), `${l.slice(0, -1)}ομαι`.normalize('NFC')] as const),
);

/** The dictionary lemma of a lemma as TAGNT or TBESG write it: a middle deponent's -ομαι (DEPONENT_LEMMAS), any other lemma as it is. */
export const dictionaryLemma = (lemma: string): string => DEPONENT_LEMMAS.get(lemma.normalize('NFC')) ?? lemma;

/** TAGNT's rows with each lemma as dictionaryLemma writes it, for layer 1 and layer 2 alike (the rows themselves are the New Testament's, not changed). */
export const dictionaryRows = (rows: readonly TagntRow[]): TagntRow[] => rows.map((r) => (dictionaryLemma(r.lemma) === r.lemma ? r : { ...r, lemma: dictionaryLemma(r.lemma) }));

/** TBESG's lemmas as dictionaryLemma writes them, each filed under its new bare letters (a lexicon's keys). */
export function dictionaryLexicon(lexicon: Lexicon): Lexicon {
  const out: Lexicon = new Map();
  for (const entries of lexicon.values()) {
    for (const e of entries) {
      const lemma = dictionaryLemma(e.lemma);
      const key = bareOf(lemma);
      const list = out.get(key) ?? [];
      list.push(lemma === e.lemma ? e : { ...e, lemma });
      out.set(key, list);
    }
  }
  return out;
}

/** One of a form's candidates from the parser: an analysis, and what produced it, the most support first. */
export interface Candidate extends Analysis {
  via: string[];
  /**
   * The ending rules' candidates only (parse): of the New Testament lemmas behind the rules that give it, those whose stem ends as its own stem does (stemClass:
   * the same vowel, or a consonant), summed as support is. A rule learned from ἐποίει (stem ποιε-) put on ἐξῆρται read as εξαρτα-ι has 33 lemmas and none of them
   * here. Analogy's candidates have none.
   */
  stemSupport?: number;
  /** Analogy's candidates only (byAnalogy; story mw-u2w5klk.30): what produced the candidate, for isThinLone, which reads its support (the pairs of forms behind it) where a rule's candidate is read by stemSupport. */
  analogy?: true;
  /**
   * A reading offered by analogy (story mw-u2w5klk.31), or by Morpheus (story mw-u2w5klk.32, weighMorpheus, whose `source` is `morpheus`), beside a lone candidate on thin support (derive.ts), for the model to weigh. In memory only, like
   * `analogy`. The agreement check and the address rule never read it (agreement.ts ownReadings): a pending imperative stays an imperative, and agreement settles on
   * a reading the rules or layer 1 gave. Not counted by isThinLone.
   */
  beside?: true;
}

export interface Triple {
  /** as TAGNT writes it */
  form: string;
  lemma: string;
  morph: string;
}

/** The distinct (form, lemma, parsing) triples of the rows, a form compared as keyOf writes it; the first row of each kept, in the rows' order. */
export function triplesOf(rows: readonly TagntRow[]): Triple[] {
  const seen = new Map<string, Triple>();
  for (const { form, lemma, morph } of rows) {
    const k = `${keyOf(form)}|${lemma}|${morph}`;
    if (!seen.has(k)) seen.set(k, { form, lemma, morph });
  }
  return [...seen.values()];
}

// ---------------------------------------------------------------- undoing the augment, reduplication and a compound's prefix

/** The prepositions a compound verb may begin with, as bareOf writes them. */
export const PREPS = ['αμφι', 'ανα', 'αντι', 'απο', 'δια', 'εισ', 'εκ', 'εν', 'επι', 'κατα', 'μετα', 'παρα', 'περι', 'προ', 'προσ', 'συν', 'υπερ', 'υπο'];
const ASPIRATE: Readonly<Record<string, string>> = { π: 'φ', τ: 'θ', κ: 'χ' };
/** The temporal augment: a long vowel at the front read back as the short ones it may lengthen (ηυ- from ευ- or αυ-, η- from α-, ε- or αι-). */
const TEMPORAL: ReadonlyArray<[string, readonly string[]]> = [
  ['ηυ', ['ευ', 'αυ']],
  ['ει', ['ε']],
  ['η', ['α', 'ε', 'αι']],
  ['ω', ['ο']],
];
const VOWELS = 'αεηιουω';

/** A preposition as written before a vowel or the augment: elided (επ-), maybe aspirated (εφ-); εκ as εξ; περι and προ never elide. */
function elidedForms(p: string): string[] {
  if (p === 'εκ') return ['εξ'];
  if (p === 'περι' || p === 'προ' || !VOWELS.includes(p.at(-1) ?? '')) return [p];
  const e = p.slice(0, -1);
  const out = [e];
  const aspirate = ASPIRATE[e.at(-1) ?? ''];
  if (aspirate) out.push(e.slice(0, -1) + aspirate);
  return out;
}

/** συν and εν as written before the next letter: συμ-, συγ-, συλ-, συσ-; εμ-, εγ-, ελ-. */
function assimilated(p: string, next: string): string {
  if (p === 'συν') {
    if ('βπφμψ'.includes(next)) return 'συμ';
    if ('γκχξ'.includes(next)) return 'συγ';
    if (next === 'λ') return 'συλ';
    if (next === 'σ') return 'συσ';
  }
  if (p === 'εν') {
    if ('βπφμψ'.includes(next)) return 'εμ';
    if ('γκχξ'.includes(next)) return 'εγ';
    if (next === 'λ') return 'ελ';
  }
  return p;
}

/** 'none': the form as it stands; 'aug': an augment undone (also inside a compound, after its prefix); 'redup': a reduplication undone. */
export type Undone = 'none' | 'aug' | 'redup';

export interface Variant {
  /** the form's letters with the augment, reduplication or a compound's augment undone */
  g: string;
  type: Undone;
}

/**
 * Ways to read a form (bareOf's letters) with its augment or reduplication undone, the form itself first: ἐρρ- as ρ-; a syllabic ε- before a
 * consonant dropped; a temporal augment read back (TEMPORAL); a consonant + ε + the same consonant (or its aspirate) at the front dropped as a
 * reduplication; and inside a compound, the augment after an elided or assimilated prefix undone (επεφερετο -> επιφερετο, ενεβλεψεν -> εμβλεψεν).
 * Each reading once: the probe tried an elided prefix's reading twice, counting its rules double (docs/lxx-derivation.md, 'What the move changed').
 */
export function unaugment(f: string): Variant[] {
  const out: Variant[] = [{ g: f, type: 'none' }];
  if (f.startsWith('ερρ')) out.push({ g: f.slice(2), type: 'aug' });
  if (f[0] === 'ε' && f[1] && !VOWELS.includes(f[1])) out.push({ g: f.slice(1), type: 'aug' });
  for (const [t, froms] of TEMPORAL) if (f.startsWith(t)) for (const fr of froms) out.push({ g: fr + f.slice(t.length), type: 'aug' });
  if (f[1] === 'ε' && f[0] && !VOWELS.includes(f[0]) && (f[2] === f[0] || ASPIRATE[f[0]] === f[2])) out.push({ g: f.slice(2), type: 'redup' });
  for (const p of PREPS) {
    for (const e of elidedForms(p)) {
      if (f.startsWith(e + 'ε') && f.length > e.length + 2 && !VOWELS.includes(f[e.length + 1])) {
        const rest = f.slice(e.length + 1);
        out.push({ g: assimilated(p, rest[0]) + rest, type: 'aug' });
        if (e !== p && p !== 'εκ') out.push({ g: p + rest, type: 'aug' });
      }
      for (const [t, froms] of TEMPORAL) {
        if (f.startsWith(e + t) && f.length > e.length + t.length + 1) {
          for (const fr of froms) out.push({ g: e + fr + f.slice(e.length + t.length), type: 'aug' });
        }
      }
    }
  }
  const seen = new Set<string>();
  return out.filter((v) => !seen.has(`${v.type}|${v.g}`) && Boolean(seen.add(`${v.type}|${v.g}`)));
}

const commonPrefix = (a: string, b: string): number => {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
};

// ---------------------------------------------------------------- the ending rules

/** `${type}|${the form's ending}` -> `${the lemma's ending}|${parsing}` -> the lemmas that show it */
export type Rules = Map<string, Map<string, Set<string>>>;

/** `${key}#${rk}` of a rule -> how the stem it was seen on ends (stemClass) -> the lemmas that show it so (story mw-u2w5klk.28) */
export type RuleStems = Map<string, Map<string, Set<string>>>;

/**
 * How a stem ends, for a rule's stem support: its last letter when that is a vowel (the vowel of a contract verb, ποιε- or εξαρτα-, which the rule's endings leave
 * out), else 'C' for any consonant. Measured both ways on the New Testament (docs/lxx-derivation.md, 'A lone candidate on thin support'): every letter apart left
 * ἀκολουθοῦντας (ακολουθ-ουντασ as ακολουθ-εω, 22 lemmas) with none, for no -εω verb's stem the New Testament shows ends in θ.
 */
export const stemClass = (stem: string): string => {
  const last = stem.at(-1) ?? '';
  return VOWELS.includes(last) ? last : 'C';
};

/** A triple's rule and the stem it leaves: the reading of the form that shares most letters with its lemma (two at least), and what is left on each side. */
function matchRule(t: Triple): { key: string; rk: string; stem: string } | undefined {
  const f = bareOf(t.form);
  const l = bareOf(t.lemma);
  let best: (Variant & { cp: number }) | undefined;
  for (const v of unaugment(f)) {
    const cp = commonPrefix(v.g, l);
    if (!best || cp > best.cp) best = { ...v, cp };
  }
  if (!best || best.cp < 2) return undefined;
  return { key: `${best.type}|${best.g.slice(best.cp)}`, rk: `${l.slice(best.cp)}|${t.morph}`, stem: l.slice(0, best.cp) };
}

/** A triple's rule: the reading of the form that shares most letters with its lemma (two at least), and what is left on each side. */
export function ruleOf(t: Triple): { key: string; rk: string } | undefined {
  const rule = matchRule(t);
  return rule && { key: rule.key, rk: rule.rk };
}

export function trainRules(triples: readonly Triple[]): Rules {
  return trainRulesAndStems(triples).rules;
}

/** The rules, and for each the last letters of the stems the New Testament shows it on (RuleStems). */
export function trainRulesAndStems(triples: readonly Triple[]): { rules: Rules; stems: RuleStems } {
  const rules: Rules = new Map();
  const stems: RuleStems = new Map();
  const add = <K, V>(m: Map<K, V>, k: K, make: () => V): V => {
    let v = m.get(k);
    if (v === undefined) m.set(k, (v = make()));
    return v;
  };
  for (const t of triples) {
    const rule = matchRule(t);
    if (!rule) continue;
    add(add(rules, rule.key, () => new Map<string, Set<string>>()), rule.rk, () => new Set<string>()).add(t.lemma);
    add(add(stems, `${rule.key}#${rule.rk}`, () => new Map<string, Set<string>>()), stemClass(rule.stem), () => new Set<string>()).add(t.lemma);
  }
  return { rules, stems };
}

// ---------------------------------------------------------------- analogy

export interface Analogy {
  /** `${ending A}|${parsing A}|${ending B}` -> parsing B -> how many pairs of forms of one lemma show it */
  pairs: Map<string, Map<string, number>>;
  /** the first four letters -> every distinct (form, lemma, parsing) that begins so */
  byPrefix: Map<string, Array<{ f: string; lemma: string; morph: string }>>;
}

/** Two forms of one lemma that share three letters or more, each with an ending of six letters or fewer, make an ending pair. */
export function trainAnalogy(triples: readonly Triple[]): Analogy {
  const byLemma = new Map<string, Array<{ f: string; morph: string }>>();
  for (const t of triples) {
    let forms = byLemma.get(t.lemma);
    if (!forms) byLemma.set(t.lemma, (forms = []));
    forms.push({ f: bareOf(t.form), morph: t.morph });
  }
  const pairs: Analogy['pairs'] = new Map();
  const byPrefix: Analogy['byPrefix'] = new Map();
  for (const [lemma, forms] of byLemma) {
    const uniq = [...new Map(forms.map((x) => [`${x.f}|${x.morph}`, x])).values()];
    for (const a of uniq) {
      const p4 = a.f.slice(0, 4);
      let near = byPrefix.get(p4);
      if (!near) byPrefix.set(p4, (near = []));
      near.push({ f: a.f, lemma, morph: a.morph });
      for (const b of uniq) {
        if (a === b) continue;
        const cp = commonPrefix(a.f, b.f);
        if (cp < 3 || a.f.length - cp > 6 || b.f.length - cp > 6) continue;
        const k = `${a.f.slice(cp)}|${a.morph}|${b.f.slice(cp)}`;
        let m = pairs.get(k);
        if (!m) pairs.set(k, (m = new Map()));
        m.set(b.morph, (m.get(b.morph) ?? 0) + 1);
      }
    }
  }
  return { pairs, byPrefix };
}

// ---------------------------------------------------------------- names that do not decline (story mw-u2w5klk.13)

/** A name that does not decline, by its lemma, and the gender(s) it takes ('M', 'F', 'N'; none known means all three). */
export interface NameEntry {
  lemma: string;
  genders: readonly string[];
}

export interface NameIndex {
  /** bareOf(a spelling of the name) -> the names written so: TAGNT's one spelling, or TBESG's lemma */
  spelling: Map<string, NameEntry[]>;
  /** the lemma -> the name, for a lemma the parser or layer 1 proposed in one case only */
  lemma: Map<string, NameEntry>;
}

export const NO_NAMES: NameIndex = { spelling: new Map(), lemma: new Map() };

/** The cases a name is offered in, in the order TAGNT lists them; a name that does not decline is singular. */
export const NAME_CASES = ['N', 'G', 'D', 'A', 'V'] as const;
const GENDERS = ['M', 'F', 'N'] as const;
export const isCapital = (s: string): boolean => {
  const first = [...s.normalize('NFC')][0] ?? '';
  return first !== first.toLowerCase();
};

/**
 * The names that do not decline, from the two sources, TAGNT first.
 * TAGNT: a lemma written with a capital, tagged a person or a place (Μαγδαληνή, a woman of Magdala, is not), whose every New Testament noun row (any case, singular or plural) is one spelling, bare letters, in at least two of the
 * nominative, genitive, dative and accusative: Ἀδάμ is ἀδάμ in the nominative, genitive and dative; Ἰησοῦς has Ἰησοῦ, Ἰησοῦς, Ἰησοῦν. A neuter in the nominative and
 * accusative alone shares one form whatever its class, so it is not enough; a name with a plural is declined. The vocative is not counted: Ἰούδα is genitive and vocative.
 * TBESG (readTbesgNames): the rest, a name whose text says `indecl.` that the New Testament has too rarely or not at all (Καϊνάν, Ἰωβήλ).
 * TAGNT's lemma stands where both give the same one. A TAGNT lemma that lists spellings ('Δαυείδ, Δαυίδ, Δαβίδ') is kept as TAGNT writes it, as layer 1 does.
 */
export function indeclinableNames(rows: readonly TagntRow[], tbesg: readonly TbesgName[] = []): NameIndex {
  const seen = new Map<string, { spellings: Set<string>; cases: Set<string>; genders: Set<string>; plural: boolean; name: boolean }>();
  for (const r of rows) {
    const m = /^N-([NGDAV])([SP])([MFN])$/.exec(r.morph);
    if (!m || !isCapital(r.lemma)) continue;
    let s = seen.get(r.lemma);
    if (!s) seen.set(r.lemma, (s = { spellings: new Set(), cases: new Set(), genders: new Set(), plural: false, name: false }));
    if (r.name) s.name = true;
    s.spellings.add(bareOf(r.form));
    s.cases.add(m[1]);
    s.genders.add(m[3]);
    if (m[2] === 'P') s.plural = true;
  }
  const names: NameIndex = { spelling: new Map(), lemma: new Map() };
  const add = (spelling: string, entry: NameEntry): void => {
    let list = names.spelling.get(spelling);
    if (!list) names.spelling.set(spelling, (list = []));
    if (!list.some((e) => e.lemma === entry.lemma)) list.push(entry);
    names.lemma.set(entry.lemma, entry);
  };
  for (const [lemma, s] of [...seen].sort(([a], [b]) => byCode(a, b))) {
    const shown = [...s.cases].filter((c) => 'NGDA'.includes(c));
    const neuterOnly = s.genders.size === 1 && s.genders.has('N');
    const enough = shown.length >= 2 && (!neuterOnly || shown.some((c) => c === 'G' || c === 'D'));
    if (!s.name || s.plural || s.spellings.size !== 1 || !enough) continue;
    add([...s.spellings][0], { lemma, genders: GENDERS.filter((g) => s.genders.has(g)) });
  }
  // TAGNT's evidence of declining beats a line of TBESG's text: Ἰούδας has Ἰούδα, Ἰούδαν and Ἰούδᾳ in the New Testament, and TBESG's entry also says indecl. of its tribe's spelling
  // (a variant spelling that shares no stem is not declining: Σαούλ has Σαῦλος in a minor edition, and TBESG says indecl. of Σαούλ; only spellings that share three letters with another count)
  const declined = new Set([...seen].filter(([, s]) => declinesInTagnt(s.spellings)).map(([lemma]) => lemma));
  // a TAGNT lemma that lists spellings ('Δαυείδ, Δαυίδ, Δαβίδ') is the one name its listed spellings are: TBESG's own entry for each is not a second lemma, and each spelling is read as that name
  const listed = new Map<string, NameEntry>();
  for (const [lemma, entry] of names.lemma) for (const part of lemma.split(', ')) if (part !== lemma) listed.set(part.normalize('NFC'), entry);
  for (const [part, entry] of listed) add(bareOf(part), entry);
  for (const t of tbesg) {
    if (names.lemma.has(t.lemma) || declined.has(t.lemma) || listed.has(t.lemma.normalize('NFC'))) continue;
    add(bareOf(t.lemma), { lemma: t.lemma, genders: t.genders });
  }
  return names;
}

/** Whether a name's spellings in TAGNT show it declining: two spellings that share their first three letters (Ἰούδα, Ἰούδαν, Ἰούδᾳ), not a variant that is another word (Σαῦλος for Σαούλ). */
function declinesInTagnt(spellings: ReadonlySet<string>): boolean {
  const list = [...spellings];
  return list.some((a, i) => list.some((b, j) => i !== j && commonPrefix(a, b) >= 3));
}

/**
 * The candidates an indeclinable name is owed that the word does not have: for a form written with a capital that is a spelling of such a name, or, when it is
 * none, for which layer 1 or the parser proposed such a lemma (Ἰωβέλ, proposed as Ἰωβήλ in one case; Καινάν also gets Κάϊν from the parser, which it is not), every case of the name's gender in the lemma's own name. A name
 * with no gender known is offered in all three. Only the readings the word lacks, in the order of the cases.
 */
export function nameCandidates(form: string, have: ReadonlyArray<{ lemma: string; morph: string }>, names: NameIndex): Array<{ lemma: string; morph: string }> {
  if (!isCapital(form)) return [];
  const found = new Map<string, NameEntry>();
  for (const e of names.spelling.get(bareOf(form)) ?? []) found.set(e.lemma, e);
  if (found.size === 0) {
    for (const c of have) {
      const e = names.lemma.get(c.lemma);
      if (e) found.set(e.lemma, e);
    }
  }
  return readingsOfNames(found.values(), have);
}

/** Every case of each name's gender in the name's own lemma, less the readings `have` already holds, in the order of the cases. */
function readingsOfNames(entries: Iterable<NameEntry>, have: ReadonlyArray<{ lemma: string; morph: string }>): Array<{ lemma: string; morph: string }> {
  const owned = new Set(have.map((c) => `${c.lemma}|${c.morph}`));
  const out: Array<{ lemma: string; morph: string }> = [];
  for (const e of entries) {
    for (const g of e.genders.length ? e.genders : GENDERS) {
      for (const c of NAME_CASES) {
        const morph = `N-${c}S${g}`;
        if (!owned.has(`${e.lemma}|${morph}`)) out.push({ lemma: e.lemma, morph });
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------- names one letter from a form (story mw-u2w5klk.949)

/** The letters themselves, and the letters less each one of them: two strings one letter apart (a swap, a drop or an addition) share one of these. */
const shortened = (letters: string): string[] => [letters, ...[...letters].map((_, i) => `${letters.slice(0, i)}${letters.slice(i + 1)}`)];
const NEAR_INDEXES = new WeakMap<NameIndex, Map<string, string[]>>();

/** How two spellings differ by one letter: 0 the last letter swapped, 1 another letter swapped, 2 one letter dropped or added; undefined when they are not one letter apart. */
function oneLetterApart(a: string, b: string): 0 | 1 | 2 | undefined {
  if (a.length === b.length) {
    const differ = [...a].flatMap((ch, i) => (ch === b[i] ? [] : [i]));
    return differ.length !== 1 ? undefined : differ[0] === a.length - 1 ? 0 : 1;
  }
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  return long.length === short.length + 1 && shortened(long).includes(short) ? 2 : undefined;
}

/**
 * The spellings of names that do not decline (names.spelling, bare letters) one letter from a capitalised form that is itself none: what a misprint of Swete's may stand for (.815: any letter, not only the γ for λ of
 * misprintedNameForm). A swap of the last letter first, then another swap, then a letter dropped or added. It is a resemblance and no proof (Γαί is as near Γάδ): the caller offers the name beside the form's own readings.
 */
export function nearNameSpellings(form: string, names: NameIndex): string[] {
  if (!isCapital(form)) return [];
  const letters = bareOf(form);
  if (names.spelling.has(letters)) return [];
  let index = NEAR_INDEXES.get(names);
  if (!index) {
    NEAR_INDEXES.set(names, (index = new Map()));
    for (const spelling of names.spelling.keys()) {
      for (const key of new Set(shortened(spelling))) index.set(key, [...(index.get(key) ?? []), spelling]);
    }
  }
  const near = new Map<string, number>();
  for (const key of shortened(letters)) {
    for (const spelling of index.get(key) ?? []) {
      const how = oneLetterApart(letters, spelling);
      if (how !== undefined) near.set(spelling, how);
    }
  }
  return [...near.keys()].sort((a, b) => near.get(a)! - near.get(b)! || byCode(a, b));
}

/** Every case of the names one letter from a form (nearNameSpellings), in that order, less the readings `have` already holds. */
export function nearNameReadings(form: string, have: ReadonlyArray<{ lemma: string; morph: string }>, names: NameIndex): Array<{ lemma: string; morph: string }> {
  const found = new Map<string, NameEntry>();
  for (const spelling of nearNameSpellings(form, names)) for (const e of names.spelling.get(spelling) ?? []) found.set(e.lemma, e);
  return readingsOfNames(found.values(), have);
}

/**
 * The names of a word Swete prints in lower case that he writes with a capital elsewhere (story mw-u2w5klk.960, .818: κύρου, Ezr.5:17#21, the king's Κύρου): every case of the indeclinable names spelled so
 * (indeclinableNames), and the readings of the capital spelling that have a capital lemma (`analyses`: Morpheus's of it, since no lexicon here has Κῦρος), less the readings `have` already holds. The caller has seen
 * that the capital spelling is Swete's: a common word's own readings stay, ahead of these.
 */
export function lowerCaseNameReadings(
  form: string,
  have: ReadonlyArray<{ lemma: string; morph: string }>,
  names: NameIndex,
  analyses: ReadonlyArray<{ lemma: string; code: string }> = [],
): Array<{ lemma: string; morph: string; from: 'name' | 'morpheus' }> {
  if (isCapital(form)) return [];
  const out: Array<{ lemma: string; morph: string; from: 'name' | 'morpheus' }> = readingsOfNames(names.spelling.get(bareOf(form)) ?? [], have).map((n) => ({ ...n, from: 'name' }));
  const owned = new Set([...have, ...out].map((c) => `${c.lemma}|${c.morph}`));
  for (const a of analyses) {
    if (!isCapital(a.lemma) || !a.code.startsWith('N-') || owned.has(`${a.lemma}|${a.code}`)) continue;
    owned.add(`${a.lemma}|${a.code}`);
    out.push({ lemma: a.lemma, morph: a.code, from: 'morpheus' });
  }
  return out;
}

// ---------------------------------------------------------------- names no lexicon has: the form as its own lemma (story mw-u2w5klk.19)

/** The case, number and gender of the readings a form name is offered in: every case of every gender, singular (nothing says which gender; the article may, in the agreement check). */
export const FORM_NAME_MORPHS: readonly string[] = GENDERS.flatMap((g) => NAME_CASES.map((c) => `N-${c}S${g}`));

/**
 * The lemma a capitalised form is read as when no lexicon has it, or undefined when its ending is one Greek declines. A name that neither TAGNT nor TBESG has
 * (10,849 words of the 39 books, 4,296 forms: Γαιδάδ, Σελλά, Θόβελ, Εὑειλάτ) is a Hebrew name, and a Hebrew name's form is its lemma where it does not look declined:
 * (1) it ends in a consonant other than ς and ν (Γαιδάδ, Θόβελ, Ἰεροβοάμ); (2) it ends in -ν with the acute or grave on the α or ω before it (Ἰωναθάν, Χεβρών), which the
 * accusative of a Greek name (-ον, -ην, -ιν; Ἰούδαν with the accent earlier; the circumflex -ῶν, -ᾶν) does not; (3) it ends in α, ι, η, ο, ω or υ with the acute or grave on that
 * last vowel (Σελλά, Νεφθαλεί, Ἰερειχώ, Βαναιού, Νοό), a Greek name's nominative never being accented on its last syllable; (4) it ends in -ε after a vowel that is an ε or carries an accent
 * (Βηρσάβεε, Ἐσθεῖε, Μανῶε; story mw-u2w5klk.418); (5) -όσθε, -όσθαι (Μεμφιβόσθε); (6) -ν after an acute or grave on an ι, on a four-letter or longer ε, on the υ of -ούν, or after -άι, -αῖ (Ἀστίν, Σεμέν, Ἰδιθούν, Μεσράιν); (7) -άι (Γεθθάι); (8) an accent, the grave too, on a last ε after a consonant other than θ, π, β, δ (Ἀχειρέ, Σομέ); (9) -χς (Ῥήχς) (story mw-u2w5klk.510). Not -ς (Greek's nominative and so many other cases), not any other -ε or -ο (a vocative with the accent earlier, an aorist imperative in -θέ, -πέ, -βέ, -δέ, a verb with its enclitic), not an unaccented or circumflex vowel (Μειχαία, Μωσῇ), not a word of fewer than three letters unless it ends in a consonant other than ν and ς (Ὤγ, Ὥρ: story mw-u2w5klk.438; not Ὤ, Ἦ, Ὢν). The lemma is the
 * form in NFC, its grave an acute (a word's grave in the running text). The accent and breathing are the form's own, which a dictionary may write otherwise (Ζοροβαβέλ for Ζοροβάβελ).
 * Measured on the New Testament's own names (docs/lxx-derivation.md, 'Names no lexicon has').
 */
export function formNameLemma(form: string): string | undefined {
  const f = form.normalize('NFC');
  if (!isCapital(f) || !/^[\p{Script=Greek}]+$/u.test(f) || [...f].length < 2) return undefined;
  const d = f.normalize('NFD').toLowerCase();
  const m = /([αεηιουω])([\u0300-\u036f]*)(ν?)$/.exec(d);
  const last = [...d.replace(/[\u0300-\u036f]/g, '')].at(-1) ?? '';
  const lemma = f.normalize('NFD').replaceAll('\u0300', '\u0301').normalize('NFC');
  // a Hebrew letter or name in -χς (Ῥήχς of Lamentations): Greek writes ξ for a κς, γς, and no word of its own ends in χς (story mw-u2w5klk.510)
  if (/χς$/.test(d.replace(/[\u0300-\u036f]/g, ''))) return lemma;
  if (last === 'ς') return undefined;
  // a word of two letters is a name only when it ends in a consonant a Hebrew name ends in (Ὤγ, Ὥρ); a vowel or ν ends Ὤ, Ἆ, Ὢν, Ἐν
  if ([...f].length < 3 && (/[αεηιουω]/.test(last) || last === 'ν')) return undefined;
  if (!/[αεηιουω]/.test(last) && last !== 'ν') return lemma;
  if (!m) return undefined;
  const marks = m[2].replaceAll('\u0300', '\u0301');
  const acute = marks.includes('\u0301') && !marks.includes('\u0342') && !marks.includes('\u0345');
  // (5) -όσθε and -όσθαι (Μεμφιβόσθε, Ἰεβόσθε, Ἰεβόσθαι: Bosheth): no Greek word ends so, a middle imperative's or infinitive's accent falling elsewhere (story mw-u2w5klk.510)
  if (/ο[\u0300\u0301]σθ(ε|αι)$/.test(d)) return lemma;
  if (m[3] === 'ν') {
    if (acute && 'αω'.includes(m[1])) return lemma;
    // (6) -ν after an acute or grave on an ι (Ἀστίν, Ἰερεμίν, Φαρισίν), on an ε of four letters or more (Σεμέν, Θαεσθέν), on the υ of -ούν (Ἰδιθούν), or after the -άι and -αῖ of Μεσράιν and Ἐλεισαῖν: Greek's -ιν, -εν and -υν carry no accent so, and -οῦν a circumflex (story mw-u2w5klk.510)
    return (acute && (m[1] === 'ι' || (m[1] === 'ε' && [...f].length >= 4))) || /ου[\u0300\u0301]ν$/.test(d) || /(α[\u0313\u0314]?\u0301ι\u0308?|αι\u0342)ν$/.test(d) ? lemma : undefined;
  }
  // (7) -άι, the α and the ι two syllables of a Hebrew name (Γεθθάι; Greek's αι is a diphthong accented on its ι)
  if (m[1] === 'ι' && /α[\u0313\u0314]?\u0301ι\u0308?$/.test(d)) return lemma;
  // (8) an accent, the grave too, on the last ε of a name after a consonant (Ἀχειρέ, Σομέ, Μοζέ, Ἁσουφέ): a vocative or an imperative accents back, but an aorist imperative's -θέ, -πέ, -βέ, -δέ (ἀπελθέ, εἰπέ, λαβέ, ἰδέ) is a verb's
  if (m[1] === 'ε' && m[3] === '' && acute && !/[θπβδ]ε$/.test(d.replace(/[\u0300-\u036f]/g, ''))) return lemma;
  // (4) it ends in ε straight after a vowel that is another ε (Βηρσάβεε, Ζέβεε) or carries an accent (Ἐσθεῖε, Μανῶε, Ἀδωναῖε, Γελβοῦε): Greek has no such ending in a name's place, a vocative or an imperative being accented back
  if (m[1] === 'ε' && m[3] === '' && hiatus(d)) return lemma;
  return acute && 'αιηωυο'.includes(m[1]) ? lemma : undefined;
}

/**
 * The lemma of an acrostic's letter name of one or two letters, which formNameLemma refuses for its length (Ἥ, Φή, Βή of Lamentations; story mw-u2w5klk.861): a capitalised Greek word of one or two
 * letters that ends in η with the acute or grave on it (the Hebrew he, pe and beth; a circumflex Ἦ, an unaccented Ἡ and a lone Ὤ are Greek's). The caller must have the word all of its clause (derive.ts
 * isWholeClause), as the other letter names are read; the form in NFC, its grave an acute, is the lemma. Undefined for any other word.
 */
export function letterNameLemma(form: string): string | undefined {
  const f = form.normalize('NFC');
  if (!isCapital(f) || !/^[\p{Script=Greek}]+$/u.test(f) || [...f].length > 2) return undefined;
  const m = /η([\u0313\u0314]?)([\u0300\u0301])$/.exec(f.normalize('NFD').toLowerCase());
  return m ? f.normalize('NFD').replaceAll('\u0300', '\u0301').normalize('NFC') : undefined;
}

/** Whether a form (NFD, lower case) ends in ε right after a vowel that is an ε, or that has an acute, grave or circumflex on it (a diaeresis is not an accent). */
function hiatus(d: string): boolean {
  const units = [...d.matchAll(/(\p{L})([\u0300-\u036f]*)/gu)];
  const before = units.at(-2);
  if (!before || units.at(-1)?.[1] !== 'ε' || !'αεηιουω'.includes(before[1])) return false;
  return before[1] === 'ε' || /[\u0300\u0301\u0342]/.test(before[2]);
}

/** The readings a name from its form alone is offered: its form as the lemma, in every case of every gender (FORM_NAME_MORPHS), and a name in -είν the masculine plural besides. */
export const formNameCandidates = (lemma: string): Array<{ lemma: string; morph: string }> => [
  ...FORM_NAME_MORPHS.map((morph) => ({ lemma, morph })),
  // a name in -είν is also a people in the Hebrew plural (Χεττιείν, Ῥαφαείν, Ὀμμείν; story mw-u2w5klk.713): the masculine plural in each case
  ...(/[εέὲ][ιίὶ]ν$/u.test(lemma.normalize('NFC')) ? NAME_CASES.map((c) => ({ lemma, morph: `N-${c}PM` })) : []),
];

/**
 * The name a capitalised form is Swete's misprint of (story mw-u2w5klk.671): the form with its last letter γ written for λ (Ἰσραὴγ, Eze.37:19#21, for Ἰσραήλ) is a spelling of a name that does not decline (names.spelling),
 * and the form itself is none. The corrected form carries the form's own accents and breathings; undefined for any other word.
 */
export function misprintedNameForm(form: string, names: NameIndex): string | undefined {
  const f = form.normalize('NFC');
  if (!isCapital(f) || names.spelling.has(bareOf(f)) || !/γ$/u.test(f)) return undefined;
  const corrected = `${f.slice(0, -1)}λ`;
  return names.spelling.has(bareOf(corrected)) ? corrected : undefined;
}

const acuteOf = (f: string): string => f.normalize('NFD').replaceAll('\u0300', '\u0301').normalize('NFC');

/** The cases an indeclinable name in -ς (Ἰαβείς, Ἀγχούς, Ἀμείς, Σελλής) is offered besides its nominative, in the order of the cases: the Septuagint writes it after a genitive, a dative or an accusative as it writes it alone. */
const INDECLINABLE_S_CASES = ['G', 'D', 'A'] as const;

/**
 * A name in -ίτης or -ίτις (Γαλααδείτης, Γαλααδείτις) cut from its case ending (story mw-u2w5klk.491): the stem through its τ, the ι given the acute (the short endings -ται, -τιν carry a circumflex on it,
 * Γαλααδεῖτιν; -τῶν carries its own accent, Μωαβειτῶν), and the ending bare. Undefined for another form, for one whose ι follows a vowel other than ε or α (a verb's -οιται), and for one with an accent
 * before the ι and another on it.
 */
function itisParts(f: string): { stem: string; end: 'αι' | 'ιν' | 'ιδι' | 'ιδας' | 'ων' } | undefined {
  const m = /^(.+)ι([\u0300\u0301\u0342]?)τ(.*)$/u.exec(f.normalize('NFD'));
  if (!m) return undefined;
  const [, before, mark, tail] = m;
  const end = tail.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (end !== 'αι' && end !== 'ιν' && end !== 'ιδι' && end !== 'ιδας' && end !== 'ων') return undefined;
  const letter = /(\p{L})[\u0300-\u036f]*$/u.exec(before)?.[1]?.toLowerCase() ?? '';
  if (!letter || ('αεηιουω'.includes(letter) && letter !== 'ε' && letter !== 'α')) return undefined;
  const early = /[\u0300\u0301\u0342]/.test(before);
  if (early && mark) return undefined;
  return { stem: `${before}ι${early ? '' : '\u0301'}τ`.normalize('NFC'), end };
}

const DIPHTHONGS: ReadonlySet<string> = new Set(['αι', 'ει', 'οι', 'υι', 'αυ', 'ευ', 'ου', 'ηυ']);

/**
 * A neuter plural lemma in -α (Γάλγαλα) from a stem (Γαλγαλ): the stem and α, the accent recessive, the acute on the antepenult of three syllables or more and on the penult of two (the final α is short), the
 * breathing kept. A diphthong is one syllable and takes the accent on its second vowel.
 */
function neuterPluralLemma(stem: string): string {
  const units = [...`${stem}α`.normalize('NFD').matchAll(/(\p{L})([\u0300-\u036f]*)/gu)].map((m) => ({ ch: m[1].toLowerCase(), raw: m[1], marks: m[2].replace(/[\u0300\u0301\u0342]/g, '') }));
  const nuclei: number[] = []; // the index of the last vowel of each syllable
  for (let i = 0; i < units.length; i++) {
    if (!'αεηιουω'.includes(units[i].ch)) continue;
    const next = units[i + 1];
    const diphthong = next !== undefined && !next.marks.includes('\u0308') && DIPHTHONGS.has(units[i].ch + next.ch);
    nuclei.push(diphthong ? i + 1 : i);
    if (diphthong) i++;
  }
  const at = nuclei.length >= 3 ? nuclei[nuclei.length - 3] : nuclei[0];
  return units.map((u, i) => `${u.raw}${u.marks}${i === at ? '\u0301' : ''}`).join('').normalize('NFC');
}

/**
 * The cases of a plural name (story mw-u2w5klk.438: Γαλγάλοις and Γαλγάλων, 1Sa.13:4#26 and 13:15#7), or undefined for a form that is not plural. Two kinds, told apart by where the accent falls: (1) a people in -αῖος
 * (Φερεζαῖος, Εὑαῖος): its nominative and vocative in -αῖοι, its genitive in -αίων, dative in -αίοις and accusative in -αίους, under the lemma in -αῖος; (2) a place named in the neuter plural (Γάλγαλα), its dative
 * in -οις and its genitive in -ων with no accent on the ending, under the lemma in -α with the accent recessive (neuterPluralLemma). A name in -οις is never a nominative singular, so a form in -οις or an unaccented -ων
 * that is neither kind has no reading here.
 */
function pluralNameReadings(f: string): Array<{ lemma: string; morph: string }> | undefined {
  const d = f.normalize('NFD');
  const peoples: ReadonlyArray<[RegExp, string[]]> = [
    [/^(.+α)ι\u0342οι$/u, ['N-NPM', 'N-VPM']],
    [/^(.+α)ι\u0301ων$/u, ['N-GPM']],
    [/^(.+α)ι\u0301οις$/u, ['N-DPM']],
    [/^(.+α)ι\u0301ους$/u, ['N-APM']],
  ];
  for (const [shape, morphs] of peoples) {
    const m = shape.exec(d);
    if (m) return morphs.map((morph) => ({ lemma: `${m[1]}ι\u0342ος`.normalize('NFC'), morph }));
  }
  // (3) a people in -ανός or -ηνός (Θαιμανός, Ἁγαρηνός), an oxytone: its genitive plural carries the circumflex on the ending (Θαιμανῶν, Ἁγαρηνῶν; story mw-u2w5klk.510)
  const oxytone = /^([^\u0300\u0301\u0342]*[αη]ν)ω\u0342ν$/u.exec(d);
  if (oxytone) return [{ lemma: `${oxytone[1]}ο\u0301ς`.normalize('NFC'), morph: 'N-GPM' }];
  // the ending bare (no accent or breathing between its letters) after a consonant: a place
  const place = /^(.*[^\u0300-\u036fαεηιουω])(οις|ων)$/u.exec(d);
  if (place && /[αεηιουω]/.test(place[1])) return [{ lemma: neuterPluralLemma(place[1].normalize('NFC')), morph: place[2] === 'ων' ? 'N-GPN' : 'N-DPN' }];
  return /οις$/.test(d.replace(/[\u0300-\u036f]/g, '')) ? [] : undefined;
}

/**
 * The readings of a name in -ς that Greek does not decline (Ἰαβείς, Ἀγχούς, Καδής, Σελλής, Φεινεές, Βαιθσάμυς, Ἰωάς: the acute on its last syllable, not the circumflex of Μωσῆς): its nominative, masculine and feminine, then its genitive, dative and
 * accusative in both genders, the form as the lemma. None for another form. The rule of declinedNameReadings and of nameBesideMorpheus (a name Morpheus reads with a capital lemma gives it the nominative alone: Καδής N-NSM).
 */
export function indeclinableSReadings(form: string): Array<{ lemma: string; morph: string }> {
  const f = acuteOf(form.normalize('NFC'));
  const d = f.normalize('NFD');
  const bare = d.replace(/[\u0300-\u036f]/g, '').toLowerCase();
  // the acute on the last syllable (Καδής), or, for a name in -ης, on an earlier one (Κάδης, story mw-u2w5klk.509: a feminine place Swete writes in the genitive, dative and accusative with the nominative's letters); never the circumflex
  const lastAcute = /\u0301\u0345?$/.test(d.replace(/ς$/, ''));
  // an -υς name too (Βαιθσάμυς, story mw-u2w5klk.523) takes its acute earlier; a Greek -ες or -ας name has it on its last syllable or is not read here (Ἀνδρέας)
  const earlierAcute = /(ης|υς)$/.test(bare) && !/[\u0342]/.test(d) && /\u0301/.test(d);
  if (!f.endsWith('ς') || /^(.+)ιδος$/u.test(f) || !(lastAcute || earlierAcute) || !/(ει|ου|ι|η|ω|[εαυ])ς$/.test(bare)) return [];
  const out: Array<{ lemma: string; morph: string }> = [];
  for (const g of 'MF') out.push({ lemma: f, morph: `N-NS${g}` });
  for (const g of 'MF') for (const k of INDECLINABLE_S_CASES) out.push({ lemma: f, morph: `N-${k}S${g}` });
  return out;
}

/**
 * The readings of a name in -ς that indeclinableSReadings does not take (story mw-u2w5klk.843, a fold of .670 .819): Φαθωρῆς with the circumflex, Τάφναις and every name in -ις with its acute earlier, Φορός with the acute on
 * its -ός. The genitive, dative and accusative of both genders (of the masculine alone for -ός, a man's name; the genitive alone for -ῆς), the form as the lemma, in the order of the cases. None for another form: a name in -ῆς that
 * carries no circumflex, a name in -ιδος, a lower-case word. Μωσῆς, Μωϋσῆς is none (a Greek name, declined).
 */
function undeclinedSReadings(form: string): Array<{ lemma: string; morph: string }> {
  const f = acuteOf(form.normalize('NFC'));
  const d = f.normalize('NFD');
  const bare = d.replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (!f.endsWith('ς') || /^(.+)ιδος$/u.test(f)) return [];
  // (Μωσῆς, Μωϋσῆς is the one name in -ῆς the Septuagint declines, Μωσέως, Μωσεῖ, Μωσῆν: it has no genitive of its own letters)
  const circumflexEs = /η\u0342ς$/.test(d) && !/^μωυ?σης$/.test(bare);
  const earlierIs = /ις$/.test(bare) && !/\u0342/.test(d) && /\u0301/.test(d) && !/\u0301ς$/.test(d);
  const acuteOs = /ος$/.test(bare) && /ο\u0301ς$/.test(d);
  if (!circumflexEs && !earlierIs && !acuteOs) return [];
  // the circumflex -ῆς is a Greek name's (Μωσῆς, declined) except in the genitive, which is all the Septuagint writes of Φαθωρῆς; -ός is a man's (the masculine)
  const out: Array<{ lemma: string; morph: string }> = [];
  for (const g of acuteOs ? 'M' : 'MF') for (const k of circumflexEs ? ['G'] : INDECLINABLE_S_CASES) out.push({ lemma: f, morph: `N-${k}S${g}` });
  return out;
}

/**
 * The readings a name in a Greek ending has (story mw-u2w5klk.448, a fold of the names whose genitive, dative and accusative were guessed: Ἀβειγαίας, Ἰαβείς, Ἀγχούς, Ἰσραηλίτιδος, Μειχαία). A name in -ς is
 * (1) a Greek nominative, masculine or feminine (Μαχμάς, Ἰαβείς: the form is the lemma); (2) the genitive of a feminine in -α whose accent is not on the last syllable, the lemma the form without
 * its -ς (Ἀβειγαίας of Ἀβειγαία, Σαρουίας of Σαρουία, Καρμηλίας of Καρμηλία); (3) the genitive of a name in -ις, feminine or masculine (Ἰσραηλίτιδος of Ἰσραηλίτις, Γαλααδείτιδος of Γαλααδείτις);
 * (4) a name in -εις, -ους, -ις, -ης, -ες, -υς or -ας with the acute on that last syllable, which Greek does not decline (Ἰαβείς, Ἀγχούς, Ἀμείς, Σελλής, Φεινεές, Ἰωάς, Ῥοώς; -υς also with it earlier: Βαιθσάμυς): its genitive, dative and accusative, masculine and feminine, under the form as the lemma. A name in
 * an unaccented -ια or -ιᾳ is a case of a masculine in -ίας (Μειχαία, Μειχαίᾳ: the genitive or vocative, the dative of Μειχαίας), beside the feminine in -α it may be. One lemma a reading, the nominative's.
 */
export function declinedNameReadings(form: string): Array<{ lemma: string; morph: string }> {
  return declinedNameReadingsOf(form).map((c) => ({ ...c, lemma: itisLemma(c.lemma) }));
}

/**
 * The lemma of a feminine gentilic in -τις, one spelling for every case (story mw-u2w5klk.890: Μωαβεῖτις, the nominative as Swete writes it, and Μωαβείτις of its genitive and accusative were two lemmas, Ἀμμανίτις, Ἀμμανείτις
 * and Ἀμμανεῖτις three): -είτις, the ι with the acute, after a consonant, the spelling most of the choices rows name (PROVISIONAL, the Governor to confirm). A name with a vowel other than ε before the ι (Ἐβραῖτις) and any
 * other word is as it was.
 */
export function itisLemma(lemma: string): string {
  const d = lemma.normalize('NFD');
  const m = /^(.*?)(ε?)ι[\u0301\u0342]τις$/u.exec(d);
  // (an ι straight after a vowel other than ε is a diphthong's, Ἐβραῖτις)
  const vowelBefore = m && !m[2] && /[αηιουω][\u0300-\u036f]*$/u.test(m[1]);
  return m && !vowelBefore && m[1] !== '' && isCapital(lemma) ? `${m[1]}ει\u0301τις`.normalize('NFC') : lemma.normalize('NFC');
}

function declinedNameReadingsOf(form: string): Array<{ lemma: string; morph: string }> {
  const f = acuteOf(form.normalize('NFC'));
  // a plural name (Γαλγάλοις, Φερεζαίων) is a case of its lemma's plural, never a nominative singular (story mw-u2w5klk.438)
  const plural = pluralNameReadings(f);
  if (plural) return plural;
  const out: Array<{ lemma: string; morph: string }> = [];
  const add = (lemma: string, morph: string): void => void out.push({ lemma: lemma.normalize('NFC'), morph });
  const d = f.normalize('NFD');
  const bare = d.replace(/[\u0300-\u036f]/g, '').toLowerCase();
  // the accent on the last syllable: a nominative (Μαχμάς), never the genitive of a word in -α or -η
  const lastAccented = /[\u0301\u0342]\u0345?$/.test(d.replace(/ς$/, ''));
  if (f.endsWith('ς')) {
    add(f, 'N-NSM');
    add(f, 'N-NSF');
    const third = /^(.+)ιδος$/u.exec(f);
    if (/ας$/.test(bare) && !lastAccented) add(f.slice(0, -1), 'N-GSF');
    // a masculine in -ας after a vowel (Ἀχειμάας, Σαρουίας, Βαναίας) is a Hebrew name Swete writes in the genitive as in the nominative (story mw-u2w5klk.698: υἱοῦ Ἀχειμάας, 2Sa.18:27#13)
    if (/[αεηιουω]ας$/.test(bare) && !lastAccented) add(f, 'N-GSM');
    // the accusative plural of a name in -ίτις (Μωαβείτιδας, Ἀμμανίτιδας, 1Ki.11:1#23-24: women of Moab and Ammon; story mw-u2w5klk.713), feminine, under the nominative singular
    const itisPlural = itisParts(f);
    if (itisPlural?.end === 'ιδας') add(`${itisPlural.stem}ις`, 'N-APF');
    if (third) {
      add(`${third[1]}ις`, 'N-GSF');
      add(`${third[1]}ις`, 'N-GSM');
    }
    // the acute on the last syllable (a Hebrew name Swete writes with a Greek ending: Ἰαβείς, Ἀγχούς, Λαχείς), not a circumflex (Μωσῆς, Ἐλιοῦς: a Greek name, declined)
    for (const c of indeclinableSReadings(f)) if (!c.morph.startsWith('N-NS')) out.push(c);
    // the genitive of a name in -ών (Σαλωμῶντος of Σαλωμών, Pro.1:1#2; story mw-u2w5klk.562): -ῶντος, the stem's -ωντ- dropped before the nominative's -ν
    if (/ῶντος$/u.test(f) && [...f].length > 6) add(`${f.slice(0, -5)}ών`, 'N-GSM');
    // a Hebrew name Swete writes in a Greek ending that indeclinableSReadings does not take (story mw-u2w5klk.843; the one place the three kinds are made): -ῆς with the circumflex (Φαθωρῆς, Eze.29:14#12: a place
    // after γῇ), -ις with the accent earlier (Τάφναις, Eze.30:18#3) and -ός with the acute (Φορός, Ezr.10:25#6: a man's name after υἱῶν); the genitive (the dative and accusative too but for -ῆς), as the other names that do not decline are read
    for (const c of undeclinedSReadings(f)) add(c.lemma, c.morph);
  } else if (itisParts(f)) {
    // a name in -ίτης or -ίτις (Γαλααδείτης, Γαλααδείτις): the plural nominative and vocative in -ῖται, the accusative in -ῖτιν, the dative in -ίτιδι, the genitive plural in -ειτῶν (Γαβαωνεῖται, Βασανεῖτιν, Σουμανείτιδι, Μωαβειτῶν)
    const { stem, end } = itisParts(f) as NonNullable<ReturnType<typeof itisParts>>;
    if (end === 'αι') for (const k of 'NV') add(`${stem}ης`, `N-${k}PM`);
    else if (end === 'ων') {
      add(`${stem}ης`, 'N-GPM');
      add(`${stem}ις`, 'N-GPF');
    } else for (const g of 'FM') add(`${stem}ις`, `N-${end === 'ιν' ? 'A' : 'D'}S${g}`);
  } else if (/(ον|[αᾶ]ν|[ηῆή]ν)$/.test(f) && !/(σαν|[κξψχγθ]αν|θ[ηή]ν)$/.test(bare)) {
    // the accusative of a masculine in -ος, -ας or -ης (Φερεζαῖον, Σεδεκίαν, Μωσῆν), and of the feminine in -α or -η (an acute on the last α or ω is a Hebrew name's, read before: formNameLemma; not the verbs' -σαν, -καν, -θην: Γενηθήτωσαν opens a quotation as a name does)
    add(`${f.slice(0, -1)}ς`, 'N-ASM');
    if (!f.endsWith('ον') && !f.endsWith('ᾶν')) add(f.slice(0, -1), 'N-ASF');
    if (f.endsWith('ον')) {
      // a form in -ίον after a consonant is also the genitive of a masculine in -ίας that Swete spells with the ending -ον (Σεδεκίον, Jer.26:1#4, after βασιλεύοντος; story mw-u2w5klk.843), as -ίου is
      const before = /(\p{L})ι\u0301$/u.exec(f.slice(0, -2).normalize('NFD').toLowerCase())?.[1];
      if (before && (!'αεηιουω'.includes(before) || before === 'ε')) add(`${f.slice(0, -2)}ας`, 'N-GSM');
      // and a neuter in -ιον (Καρμήλιον, 2Ki.2:25#8: τὸ ὄρος τὸ Καρμήλιον): the form is its own lemma, in the cases that share its ending
      if (/ιον$/.test(bare)) for (const k of ['N', 'A', 'V']) add(f, `N-${k}SN`);
    }
  } else if (/(ου|ῳ)$/.test(f)) {
    // the genitive in -ου and the dative in -ῳ of a masculine in -ος (Ἁγγαίου, Ἁγγαίῳ), and of one in -ας after a consonant and an iota (Ἀζαρίου of Ἀζαρίας, Ἰωσίου, Σεδεκίου); the long ending's acute on a diphthong is the circumflex of the nominative
    const stem = f.endsWith('ου') ? f.slice(0, -2) : f.slice(0, -1);
    const gender = f.endsWith('ου') ? 'GSM' : 'DSM';
    const inOs = `${stem.normalize('NFD').replace(/([αεο]ι)\u0301$/u, '$1\u0342').normalize('NFC')}ος`;
    const before = /(\p{L})ι\u0301$/u.exec(stem.normalize('NFD').toLowerCase())?.[1];
    // (after an ε too, a name in -είας: Ἀμεσσείου, Ὀχοζείου, which TBESG's -εῖος does not name; story mw-u2w5klk.802)
    if (before && (!'αεηιουω'.includes(before) || before === 'ε')) add(`${stem}ας`, `N-${gender}`);
    // the -ίας and -είας lemma first (story mw-u2w5klk.981): the -ιος or -εῖος beside it is mostly a name no one has (Ὀχοζεῖος for Ὀχοζείας, Ναθανίος)
    add(inOs, `N-${gender}`);
  } else if (f.endsWith('ῃ')) {
    // the dative of a masculine in -ης with the accent earlier (Παθούρῃ, Κορείτῃ, Μαδιανείτῃ: story mw-u2w5klk.510)
    add(`${f.slice(0, -1)}ης`, 'N-DSM');
  } else if (/ῇ$/.test(f)) {
    // the dative of a masculine in -ης (Μωσῇ of Μωσῆς)
    add(`${f.slice(0, -1)}ῆς`, 'N-DSM');
  } else if (/σεῖ$/.test(f)) {
    // the dative of a masculine in -σης written as the third declension has it, -εῖ (Μωσεῖ of Μωσῆς, Exo.4:27#9; story mw-u2w5klk.543)
    add(`${f.slice(0, -2)}ῆς`, 'N-DSM');
  } else if (/ῆ$/.test(f)) {
    // the genitive and the vocative of a masculine in -ης (Μωσῆ of Μωσῆς)
    add(`${f}ς`, 'N-GSM');
    add(`${f}ς`, 'N-VSM');
  } else if (f.endsWith('ᾳ')) {
    const base = f.replace(/ᾳ$/u, 'α');
    add(base, 'N-DSF');
    if (/ια$/.test(base.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))) add(`${base}ς`, 'N-DSM');
  } else if (f.endsWith('α')) {
    add(f, 'N-NSF');
    // a name in -θα, -βα, -φα or -χα (not a verb's -μεθα) is a Hebrew one that does not decline (Δεβλάθα, Eze.6:14#20, in the genitive: story mw-u2w5klk.661): every case of the feminine, as nameBesideMorpheus gives a name Morpheus has
    if (/[θβφχ]α$/.test(bare) && !/μεθα$/.test(bare)) for (const k of NAME_CASES.filter((c) => c !== 'N')) add(f, `N-${k}SF`);
    // the genitive and the vocative of a masculine in -ίας (Μειχαία of Μειχαίας): only after an iota, as the Hebrew names in -ιας are
    if (/ια$/.test(bare)) {
      add(`${f}ς`, 'N-GSM');
      add(`${f}ς`, 'N-VSM');
    }
  }
  return out;
}

/**
 * The readings a capitalised form gives as a name by its own shape (story mw-u2w5klk.418; the one rule the listing's three places share: a word with no candidate, a word the
 * lexicons read as another word, a word Morpheus alone reads): an ending a Hebrew name has (formNameLemma) or a name in -είν (Σαττείν) is its own lemma in every case of every gender
 * (`hebrewNameReadings`); a name in -ς, -α or -ᾳ is read as a Greek name is (`declinedNameReadings`, story mw-u2w5klk.448: the nominative and the oblique cases). The lemma is the form in NFC, its grave an acute. No reading for a form that is not Greek letters,
 * has fewer than two (fewer than three but for a Hebrew name's: Ὤγ), or is written in lower case.
 */
export function formNameReadings(form: string): Array<{ lemma: string; morph: string }> {
  const f = form.normalize('NFC');
  if (!isCapital(f) || !/^[\p{Script=Greek}]+$/u.test(f) || [...f].length < 2) return [];
  const hebrew = hebrewNameReadings(f);
  // a name of two letters is Hebrew's or none (Ὤγ): no Greek ending is read in it
  return hebrew.length || [...f].length < 3 ? hebrew : declinedNameReadings(f);
}

/** The readings of a name whose ending is a Hebrew one (formNameLemma) or the -είν of Σαττείν: its form as the lemma in every case of every gender; none for another. `form` is a capitalised Greek word. */
export function hebrewNameReadings(form: string): Array<{ lemma: string; morph: string }> {
  const f = form.normalize('NFC');
  const hebrew = formNameLemma(f);
  if (hebrew) {
    // a name in -ιαί is also the nominative of the masculine in -ίας, written with a Hebrew ending's accent (Βαραχιαί, 1Ch.3:20#6; Ζαχαριαί, 1Es.8:37#4; story mw-u2w5klk.890)
    const ias = /^(.+)ια[ίὶ]$/u.exec(f);
    return [...formNameCandidates(hebrew), ...(ias ? ['N-NSM', 'N-VSM'].map((morph) => ({ lemma: `${ias[1]}ίας`, morph })) : [])];
  }
  return /[εὲέ][ιὶί]ν$/u.test(f) && isCapital(f) ? formNameCandidates(acuteOf(f)) : [];
}

/** Whether a capitalised form is a case of a masculine name in -ίας or -είας that Swete writes with Greek endings (Σαμαίας, Σαμαίᾳ, Ἀμασίαν, Ἀμασία): story mw-u2w5klk.890. A form in lower case is none. */
export const iasNameForm = (form: string): boolean => isCapital(form.normalize('NFC')) && /ι(ασ|αν|α)$/.test(bareOf(form));

/**
 * What a capitalised word that only Morpheus reads is also owed as a name (story mw-u2w5klk.418: Χεβρών read as a Greek noun in the nominative and vocative, Γάλγαλα in the
 * feminine nominative and vocative, Ἰαβείς as the aorist of ἰάπτω): the readings of its own shape (formNameReadings) it does not have, and, when Morpheus knows it as a feminine
 * name in -α (a consonant before the α, as in Γάλγαλα, not a Greek -ία) written as its lemma, the other cases of that lemma, a Hebrew name in -α not declining. A word whose Morpheus
 * lemma has a capital that is not the form's own (Λυδοί, from Λυδός) is a Greek name it reads right, and is offered nothing; a name in -ς is offered only when no lemma has a capital, but for a name Greek does not decline (Καδής
 * with Morpheus's nominative alone: indeclinableSReadings). A reading is owned by its lemma's capital too, so Λεία the name is offered beside λεία the word (story mw-u2w5klk.438).
 */
export function nameBesideMorpheus(form: string, have: ReadonlyArray<{ lemma: string; morph: string }>): Array<{ lemma: string; morph: string }> {
  // a reading is owned by its lemma's letters, its capital and its parsing: Λεία (the name) is not λεία (the word), which Morpheus gives under the same letters (story mw-u2w5klk.438)
  const ownedKey = (c: { lemma: string; morph: string }): string => `${bareOf(c.lemma)}|${isCapital(c.lemma)}|${c.morph}`;
  const owned = new Set(have.map(ownedKey));
  // (a capital adjective in -ος does not stand for the masculine name of a form in -ας: Morpheus's Ἀδώνειος A-GSF is no reading of Ἀδωνείας, Adonijah; story mw-u2w5klk.698;
  // nor for the accusative of a name in -ίας: Σαμαῖος A-ASF is no reading of Σαμαίαν, Shemaiah; story mw-u2w5klk.708)
  // (nor for the dative of a name in -ίᾳ: Σαμαῖος A-DSF is no reading of Σαμαίᾳ, 1Ch.26:6#3, nor Ἰσαῖος of Ἰσαίᾳ, 2Ch.34:20#24; story mw-u2w5klk.890)
  const capitals = have.filter((c) => isCapital(c.lemma) && !(c.morph.startsWith('A-') && (/(ασ|ιαν)$/.test(bareOf(form)) || (/ια$/.test(bareOf(form)) && form.normalize('NFD').endsWith('\u0345')))));
  // a lemma with a capital that is not the form (Λυδός for Λυδοί, a Greek name Morpheus declines) or that is the form of no noun (Συριστί, an adverb) is a name Morpheus has right: it keeps what it gives
  // (not Εἴρα N-GSF for Εἴρας, 2Sa.20:26#3: a feminine's genitive is also the masculine in -ας, the name's nominative; story mw-u2w5klk.698)
  const genitiveOfFeminine = capitals.some((c) => c.morph === 'N-GSF' && `${bareOf(c.lemma)}σ` === bareOf(form));
  // (nor Ἀμόριον N-GSN for Ἀμορίου, Zep.1:1#13: the genitive of a neuter place's name in -ιον is the genitive of a man's name in -ίας or -ος as well, and a form in -ου that Morpheus reads as a neuter's alone is owed the masculine; story mw-u2w5klk.893)
  const genitiveOfNeuter = capitals.length > 0 && /(ου|ῳ)$/.test(bareOf(form)) && capitals.every((c) => /^N-[GD]SN$/.test(c.morph) && bareOf(c.lemma) !== bareOf(form));
  const owedMasculine = genitiveOfFeminine || genitiveOfNeuter;
  if (capitals.length > 0 && !owedMasculine && !capitals.some((c) => c.morph.startsWith('N-') && bareOf(c.lemma) === bareOf(form))) return [];
  // a name Morpheus has with a capital lemma of the form's own gets the cases a name Greek does not decline has (Καδής: Morpheus's N-NSM alone, a feminine genitive Deu.9:23#7), not the Greek name's readings, which it reads right
  const out = capitals.length > 0 && !owedMasculine ? [...hebrewNameReadings(form), ...indeclinableSReadings(form)] : formNameReadings(form);
  const f = form.normalize('NFC');
  const d = f.normalize('NFD').toLowerCase().replace(/[\u0300-\u036f]/g, '');
  if (/[^αεηιουω]α$/.test(d)) {
    for (const c of have) {
      if (c.morph !== 'N-NSF' || !isCapital(c.lemma) || bareOf(c.lemma) !== bareOf(f)) continue;
      for (const k of NAME_CASES) out.push({ lemma: c.lemma, morph: `N-${k}SF` });
    }
  }
  const seen = new Set<string>();
  return out.filter((c) => {
    const k = ownedKey(c);
    if (owned.has(k) || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/**
 * The syllable an accent falls on, counted from the end of the word (1 the last, 2 the next to last, 3 the one before), or undefined for a form with no accent. A diphthong is one syllable
 * (a diaeresis breaks it); the grave counts as the acute.
 */
function accentFromEnd(form: string): number | undefined {
  const units = [...form.normalize('NFD').matchAll(/(\p{L})([\u0300-\u036f]*)/gu)].map((m) => ({ ch: m[1].toLowerCase(), marks: m[2] }));
  const syllables: boolean[] = []; // whether each syllable carries an accent
  for (let i = 0; i < units.length; i++) {
    if (!'αεηιουω'.includes(units[i].ch)) continue;
    const next = units[i + 1];
    const diphthong = next !== undefined && !next.marks.includes('\u0308') && DIPHTHONGS.has(units[i].ch + next.ch);
    const accented = /[\u0300\u0301\u0342]/.test(units[i].marks + (diphthong ? next.marks : ''));
    syllables.push(accented);
    if (diphthong) i++;
  }
  const at = syllables.indexOf(true);
  return at < 0 ? undefined : syllables.length - at;
}

/**
 * The readings a name is owed beside the ones it has, by the article before it and by the shape of a place's name (story mw-u2w5klk.698, the one function of the fold of .688 .690 .691 .692 .700 .701):
 * (1) a name that does not decline (a Hebrew ending, formNameLemma; the lemma's letters are the form's: Ἄβελ for Ἀβέλ, Βαλλάθ) takes the case, number and gender of its article (`article`: the article's
 * readings, 'DSF' for τῇ, 'NPN' and 'APN' for τὰ), in the name's own lemma, when none of the article's readings is among its own (τῇ Ἀβέλ, 2Sa.20:18#13: the lexicon's Ἄβελ is masculine; τὰ Βαλλάθ, 1Ki.2:35#231:
 * a place given in the singular); an article that agrees with a reading the name has adds nothing (τῷ, τοῦ Ἀβέλ); (2) a place named in the neuter plural, a feminine singular a lexicon or Morpheus gives under its own letters
 * (Γάλγαλα: Morpheus's N-NSF, 2Sa.19:15#15 and 19:40#6; a feminine a rule of the form gave, Γαλααδείτιδα, is none), is a neuter plural when its accent falls on the syllable before the one before the last and a consonant stands before its α (Greek's -α names accent later),
 * so its nominative, accusative and vocative plural. Only the readings the word lacks. `form` is the word as Swete writes it; none for a form written in lower case.
 */
export function widerNameReadings(form: string, have: ReadonlyArray<{ lemma: string; morph: string; source?: string }>, article: readonly string[] = []): Array<{ lemma: string; morph: string }> {
  const f = form.normalize('NFC');
  if (!isCapital(f)) return [];
  const letters = bareOf(f);
  const out: Array<{ lemma: string; morph: string }> = [];
  const lemmas = [...new Set(have.filter((c) => c.morph.startsWith('N-') && isCapital(c.lemma) && bareOf(c.lemma) === letters).map((c) => c.lemma))];
  // (not a plural in -οί read as a Hebrew name by its acute last syllable: Ἁγγαρηνοί, Psa.82:7#11, is the people Ἁγγαρηνός, whose plural the article οἱ does not make a lemma's)
  const hebrew = formNameLemma(f) !== undefined && !/οι$/.test(letters);
  for (const lemma of lemmas) {
    const own = new Set(have.filter((c) => c.lemma === lemma).map((c) => c.morph));
    const add = (morph: string): void => {
      if (!own.has(morph) && !out.some((o) => o.lemma === lemma && o.morph === morph)) out.push({ lemma, morph });
    };
    // (an article of all three genders, τῶν, says nothing of the name's)
    const says = new Set(article.map((a) => a[2])).size < 3;
    if (hebrew && article.length > 0 && says && !article.some((a) => own.has(`N-${a}`))) for (const a of article) add(`N-${a}`);
    const morpheusFeminine = have.some((c) => c.lemma === lemma && c.morph === 'N-NSF' && c.source === 'morpheus');
    if (/[^αεηιουω]α$/.test(letters) && morpheusFeminine && accentFromEnd(f) === 3) for (const k of NAME_CASES.filter((c) => c !== 'G' && c !== 'D')) add(`N-${k}PN`);
  }
  return out;
}

/**
 * A name a lexicon has in the dative that its form also reads as the genitive (story mw-u2w5klk.543: Μωυσῆ, Exo.18:1#9, is the lexicon's N-DSM Μωϋσῆς, Μωσῆς, which has the iota subscript of Μωϋσῇ dropped by the accent
 * stripping): a masculine in -ης whose form ends in a circumflex η with no iota subscript is also its genitive. From a candidate `have` with a capital lemma in -ης and N-DSM, the genitive under the same lemma; none for any
 * other case, lemma or form. The vocative is Morpheus's.
 */
export function nameOtherCase(form: string, have: ReadonlyArray<{ lemma: string; morph: string }>): Array<{ lemma: string; morph: string }> {
  const d = form.normalize('NFD');
  // a name in -ιαί (Βαραχιαί, 1Ch.3:20#6) is the nominative and vocative of the lexicon's name in -ίας, the form's ending a Hebrew one's (story mw-u2w5klk.890)
  if (isCapital(form) && /ια[ίὶ]$/u.test(form.normalize('NFC'))) {
    const owned = new Set(have.map((c) => `${c.lemma}|${c.morph}`));
    const stem = bareOf(form).slice(0, -1);
    const lemmas = [...new Set(have.filter((c) => c.morph.startsWith('N-') && isCapital(c.lemma) && bareOf(c.lemma) === `${stem}σ`).map((c) => c.lemma))];
    return lemmas.flatMap((lemma) => ['N-NSM', 'N-VSM'].filter((morph) => !owned.has(`${lemma}|${morph}`)).map((morph) => ({ lemma, morph })));
  }
  if (!/η\u0342$/u.test(d)) return [];
  const owned = new Set(have.map((c) => `${c.lemma}|${c.morph}`));
  return have
    .filter((c) => c.morph === 'N-DSM' && isCapital(c.lemma) && /ησ$/.test(bareOf(c.lemma)) && !owned.has(`${c.lemma}|N-GSM`))
    .map((c) => ({ lemma: c.lemma, morph: 'N-GSM' }))
    .filter((c, i, all) => all.findIndex((x) => x.lemma === c.lemma) === i);
}

/**
 * The lemma a lexicon lists a name under when the form rules read it under one spelling of it (story mw-u2w5klk.543: TAGNT lists 'Μωϋσῆς, Μωσῆς' and the rule for Μωσῆν says Μωσῆς, a second lemma for the one man): the listed
 * lemma whose spellings, apart from a diaeresis, hold `lemma`; `lemma` itself for any other. Only a name listed with a capital and two different spellings counts ('Κιλικία, Κιλικία' is one).
 */
export function listedLemma(lemma: string, listed: Iterable<string>): string {
  const plainOf = (s: string): string => s.normalize('NFD').replace(/[\u0308]/g, '').normalize('NFC');
  const own = plainOf(lemma);
  for (const entry of listed) {
    const parts = entry.normalize('NFC').split(', ');
    if (parts.length < 2 || !isCapital(parts[0])) continue;
    const spellings = new Set(parts.map(plainOf));
    if (spellings.size > 1 && spellings.has(own) && entry.normalize('NFC') !== lemma.normalize('NFC')) return entry.normalize('NFC');
  }
  return lemma;
}

/**
 * A name a lexicon has in one gender, offered in the other too (story mw-u2w5klk.438: Ἅνναν, 1Sa.1:5#15, is the parser's Ἄννας N-ASM, and the woman's name Ἄννα N-ASF): a name whose masculine in -ας and feminine in -α share a form,
 * the accusative in -αν and the dative in -ᾳ. From a candidate `have` with a capital lemma of that letters (an accent and breathing the lexicon's own), the other gender's lemma and parsing; none for any other case or lemma.
 */
export function nameOtherGender(form: string, have: ReadonlyArray<{ lemma: string; morph: string }>): Array<{ lemma: string; morph: string }> {
  const letters = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const f = letters(form);
  const owned = new Set(have.map((c) => `${bareOf(c.lemma)}|${c.morph}`));
  const out: Array<{ lemma: string; morph: string }> = [];
  for (const c of have) {
    if (!isCapital(c.lemma)) continue;
    const lemma = c.lemma.normalize('NFC');
    const bare = letters(lemma);
    const [accusative, dative] = [f.endsWith('αν'), f.endsWith('α') && form.normalize('NFD').includes('\u0345')];
    let other: { lemma: string; morph: string } | undefined;
    if (bare.endsWith('ας') && ((c.morph === 'N-ASM' && accusative && f === `${bare.slice(0, -1)}ν`) || (c.morph === 'N-DSM' && dative && f === bare.slice(0, -1)))) {
      other = { lemma: lemma.slice(0, -1), morph: c.morph.replace('SM', 'SF') };
    } else if (bare.endsWith('α') && ((c.morph === 'N-ASF' && accusative && f === `${bare}ν`) || (c.morph === 'N-DSF' && dative && f === bare))) {
      other = { lemma: `${lemma}ς`, morph: c.morph.replace('SF', 'SM') };
    } else if (bare.endsWith('ια') && ((c.morph === 'N-ASF' && accusative && f.replace(/ει/g, 'ι') === `${bare.replace(/ει/g, 'ι')}ν`) || (c.morph === 'N-DSF' && dative && f.replace(/ει/g, 'ι') === bare.replace(/ει/g, 'ι')))) {
      // the town Σάμαρεια and the man Σαμαρίας (2Ch.11:19#9, Σαμαρίαν; story mw-u2w5klk.890): a name the lexicon spells with its ει, the form with ι: the masculine is the form's own spelling and accent
      other = { lemma: accusative ? `${form.normalize('NFC').slice(0, -1)}ς` : form.normalize('NFC').replace(/ᾳ$/u, 'ας'), morph: c.morph.replace('SF', 'SM') };
    }
    if (other && !owned.has(`${bareOf(other.lemma)}|${other.morph}`) && !out.some((o) => o.lemma === other.lemma && o.morph === other.morph)) out.push(other);
  }
  return out;
}

/**
 * A gentilic read as an adjective, offered as the noun too (story mw-u2w5klk.542: Ἀμορραῖος A-GPM, Jos.2:10#26 τῶν Ἀμορραίων, is the man's name for his people): from a candidate `have` with a capital
 * lemma in -ος and a masculine adjective parsing, the same case and number as a noun (N-GPM); none for a feminine or neuter reading, an uncapitalised lemma, or a noun reading `have` already has.
 * The caller says the capital is mid-clause and written so everywhere (a capital that only opens a clause says nothing).
 */
export function nameFromAdjective(have: ReadonlyArray<{ lemma: string; morph: string }>): Array<{ lemma: string; morph: string }> {
  const owned = new Set(have.map((c) => `${bareOf(c.lemma)}|${isCapital(c.lemma)}|${c.morph}`));
  const out: Array<{ lemma: string; morph: string }> = [];
  for (const c of have) {
    if (!isCapital(c.lemma) || !/^A-[NGDAV][SP]M$/.test(c.morph) || !bareOf(c.lemma).endsWith('οσ')) continue;
    const morph = `N${c.morph.slice(1)}`;
    if (owned.has(`${bareOf(c.lemma)}|true|${morph}`) || out.some((o) => o.lemma === c.lemma && o.morph === morph)) continue;
    out.push({ lemma: c.lemma, morph });
  }
  return out;
}

// ---------------------------------------------------------------- the cases a preposition governs (story mw-u2w5klk.27)

const PARTICIPLE_CASE = /^V-[^-]*P-([NGDAV])[SP][MFN]/;
const DECLINED_CASE = /^[A-Z]-\d?(?:[SP](?=[NGDAV][SP][MFN]))?([NGDAV])[SP]/;
/** The case of a TAGNT code that has one ('N-DSF', 'P-1GS', 'F-3GSM', 'S-1SDSM', 'V-PAP-NSM'): 'N', 'G', 'D', 'A' or 'V'; undefined for any other (PREP, V-PAN, A-NUI, N-PRI). */
export const caseOf = (morph: string): string | undefined => (morph.startsWith('V-') ? PARTICIPLE_CASE : DECLINED_CASE).exec(morph)?.[1];

/** A preposition is checked only when the New Testament shows at least this many declined words right after it. */
export const GOVERN_MIN_WORDS = 20;
/** ... and at most this share of them in the nominative or vocative: more says the word is often not a preposition there (ἕως ἡμέρα ἐστίν, John 9:4). */
export const GOVERN_MAX_NOMINATIVE = 0.01;
/** A case is one the preposition takes when at least this share of its words, and two of them, show it: one is a slip of tagging, as in TAGNT_EVIDENCE. */
export const GOVERN_MIN_SHARE = 0.005;
export const GOVERN_MIN_CASE = 2;
const GOVERNED_CASES = ['G', 'D', 'A'] as const;

/**
 * The cases each preposition governs, as the New Testament shows them: in each verse, NA28's words in TAGNT's order, the case of the word right after a word
 * tagged PREP, where that word has one (an article, noun, adjective, pronoun or participle; a conjunction, adverb, infinitive or verb is passed over, and
 * nothing is read across a verse). Of the pinned TAGNT, 20 prepositions pass GOVERN_MIN_WORDS and GOVERN_MAX_NOMINATIVE (docs/lxx-derivation.md, 'A
 * preposition's case'): ἐν takes the dative (2,705 of 2,706), εἰς the accusative, ἐπί the genitive, dative and accusative. The nominative and vocative are never
 * taken. The cases in the order genitive, dative, accusative.
 */
export function prepositionCases(rows: readonly TagntRow[]): Map<string, string[]> {
  const verses = new Map<string, TagntRow[]>();
  for (const r of rows) {
    if (!inNa28(r)) continue;
    const k = `${r.book}.${r.chapter}.${r.verse}`;
    let v = verses.get(k);
    if (!v) verses.set(k, (v = []));
    v.push(r);
  }
  const seen = new Map<string, Map<string, number>>();
  for (const v of verses.values()) {
    v.sort((a, b) => a.word - b.word);
    for (let i = 0; i + 1 < v.length; i++) {
      if (v[i].morph !== 'PREP') continue;
      const c = caseOf(v[i + 1].morph);
      if (!c) continue;
      let m = seen.get(v[i].lemma);
      if (!m) seen.set(v[i].lemma, (m = new Map()));
      m.set(c, (m.get(c) ?? 0) + 1);
    }
  }
  const out = new Map<string, string[]>();
  for (const [lemma, m] of [...seen].sort(([a], [b]) => byCode(a, b))) {
    const total = [...m.values()].reduce((s, n) => s + n, 0);
    const nominative = (m.get('N') ?? 0) + (m.get('V') ?? 0);
    if (total < GOVERN_MIN_WORDS || nominative > GOVERN_MAX_NOMINATIVE * total) continue;
    const cases = GOVERNED_CASES.filter((c) => (m.get(c) ?? 0) >= GOVERN_MIN_CASE && (m.get(c) ?? 0) >= GOVERN_MIN_SHARE * total);
    if (cases.length) out.set(lemma, cases);
  }
  return out;
}

// ---------------------------------------------------------------- the trained parser

export interface Parser {
  /** the names that do not decline (indeclinableNames): a word that is one gets every case of its gender as a candidate */
  names: NameIndex;
  rules: Rules;
  /** the last letters of the stems each rule was seen on, for a candidate's stem support (Candidate.stemSupport) */
  ruleStems: RuleStems;
  analogy: Analogy;
  lexicon: Lexicon;
  /** lemma -> what the New Testament shows it as (posKey) */
  ntPos: Map<string, Set<string>>;
  /** how many distinct triples it learned from */
  triples: number;
  /** a preposition's lemma -> the cases it governs (prepositionCases), for the agreement check */
  governs: Map<string, string[]>;
}

/** Trains the parser on TAGNT's rows (a hidden book already left out) with TBESG's lemmas, and the names that do not decline (none when not given). */
export function trainParser(tagntRows: readonly TagntRow[], tbesgLexicon: Lexicon, names: NameIndex = NO_NAMES): Parser {
  const rows = dictionaryRows(tagntRows);
  const lexicon = dictionaryLexicon(tbesgLexicon);
  const ntPos = new Map<string, Set<string>>();
  for (const r of rows) {
    let s = ntPos.get(r.lemma);
    if (!s) ntPos.set(r.lemma, (s = new Set()));
    s.add(posKey(r.morph));
  }
  const triples = triplesOf(rows);
  const { rules, stems } = trainRulesAndStems(triples);
  return { names, rules, ruleStems: stems, analogy: trainAnalogy(triples), lexicon, ntPos, triples: triples.length, governs: prepositionCases(rows) };
}

const byCode = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
/** Endings in a rule's description: '-' for none. */
const end = (s: string): string => `-${s}`;
const UNDONE_NOTE: Readonly<Record<Undone, string>> = { none: '', aug: ', augment undone', redup: ', reduplication undone' };

/** Accumulates support and descriptions per 'lemma|parsing', and gives the candidates most support first, then by lemma and parsing. */
class Found {
  private readonly support = new Map<string, number>();
  private readonly stemSupport = new Map<string, number>();
  private readonly via = new Map<string, Map<string, number>>();
  /** `stem`: how many of the n lemmas show the rule on a stem that ends as this one does; given by the ending rules, never by analogy */
  add(lemma: string, morph: string, n: number, why: string, stem?: number): void {
    const k = `${lemma}|${morph}`;
    this.support.set(k, (this.support.get(k) ?? 0) + n);
    if (stem !== undefined) this.stemSupport.set(k, (this.stemSupport.get(k) ?? 0) + stem);
    let v = this.via.get(k);
    if (!v) this.via.set(k, (v = new Map()));
    v.set(why, (v.get(why) ?? 0) + n);
  }
  get size(): number {
    return this.support.size;
  }
  candidates(order: (a: Candidate, b: Candidate) => number): Candidate[] {
    const total = [...this.support.values()].reduce((s, n) => s + n, 0);
    return [...this.support]
      .map(([k, support]) => {
        const [lemma, morph] = k.split('|');
        const via = [...this.via.get(k)!].sort(([a, n], [b, m]) => m - n || byCode(a, b)).map(([why]) => why);
        const stemSupport = this.stemSupport.get(k);
        return { lemma, morph, support, share: support / total, via, ...(stemSupport === undefined ? {} : { stemSupport }) };
      })
      .sort((a, b) => b.support - a.support || order(a, b));
  }
}

/**
 * The ending rules backwards: for each reading of the form (unaugment) and each ending of up to 12 letters (leaving two), every rule for that ending
 * whose lemma ending, put on the stem, is a TBESG lemma whose entry the parsing fits. A candidate's support is the number of New Testament lemmas
 * behind each rule that gives it, summed. Most support first, then by lemma and parsing.
 */
export function parse(form: string, parser: Parser): Candidate[] {
  const f = bareOf(form);
  const found = new Found();
  for (const v of unaugment(f)) {
    for (let s = 0; s <= Math.min(v.g.length - 2, 12); s++) {
      const gs = v.g.slice(v.g.length - s);
      const r = parser.rules.get(`${v.type}|${gs}`);
      if (!r) continue;
      const stem = v.g.slice(0, v.g.length - s);
      for (const [rk, lemmas] of r) {
        const [ls, morph] = rk.split('|');
        const entries = parser.lexicon.get(stem + ls);
        if (!entries) continue;
        for (const { lemma } of entries) {
          if (!fits(morph, entries.filter((e) => e.lemma === lemma), parser.ntPos.get(lemma))) continue;
          const sameStem = parser.ruleStems.get(`${v.type}|${gs}#${rk}`)?.get(stemClass(stem))?.size ?? 0;
          found.add(lemma, morph, lemmas.size, `rule: ${stem}${end(gs)} as ${stem}${end(ls)}${UNDONE_NOTE[v.type]} (${lemmas.size} ${lemmas.size === 1 ? 'lemma' : 'lemmas'})`, sameStem);
        }
      }
    }
  }
  return found.candidates((a, b) => byCode(a.lemma, b.lemma) || byCode(a.morph, b.morph));
}

/**
 * The parser's second method, used only when the ending rules find nothing: a New Testament form that shares the form's first k letters (k from all but
 * one down to four) whose ending pair with the form other lemmas show (-ω V-AOM-3S beside -ωσαν) gives its lemma and that pair's parsing. The longest k
 * with any candidate wins. Most support first, then by parsing and lemma.
 */
export function byAnalogy(form: string, parser: Parser): Candidate[] {
  const f = bareOf(form);
  const near = parser.analogy.byPrefix.get(f.slice(0, 4)) ?? [];
  for (let k = f.length - 1; k >= 4; k--) {
    const found = new Found();
    for (const n of near) {
      if (commonPrefix(n.f, f) < k) continue;
      const m = parser.analogy.pairs.get(`${n.f.slice(k)}|${n.morph}|${f.slice(k)}`);
      if (!m) continue;
      for (const [morph, c] of m) found.add(n.lemma, morph, c, `analogy: ${n.f} (${n.lemma} ${n.morph}), ${end(n.f.slice(k))} beside ${end(f.slice(k))} (${c} pairs)`);
    }
    if (found.size) return found.candidates((a, b) => byCode(a.morph, b.morph) || byCode(a.lemma, b.lemma)).map((c) => ({ ...c, analogy: true as const }));
  }
  return [];
}

/** Layer 2 takes the parser's first candidate when it is the only one, or when it has at least 90% of the support. */
export const PARSER_DOMINANT = 0.9;
/** The parser is less sure than a form the New Testament has: confidence is 0.75 x the candidate's share. */
export const PARSER_CONFIDENCE = 0.75;

/**
 * An ending rule's lone candidate is taken only when at least this many New Testament lemmas show its rules on a stem that ends as its own does
 * (Candidate.stemSupport, stemClass; story mw-u2w5klk.28). Measured on the New Testament itself, each of its 27 books hidden in turn from the form index and
 * the parser, over the 4,438 words whose form the other books lack and for which the rules leave one candidate (`npm run lxx:lone-support`; docs/lxx-derivation.md,
 * 'A lone candidate on thin support'): right on lemma and full parsing for 79.4% of those with a stem support of 0, 78.6% of 1, 86.6% of 2, 92.6% of 3 and
 * 97.9% of 4. 4 is the least at which the lone candidates taken are right at least 98% of the time together (98.0%), the bar's line for full parsing.
 */
export const LONE_MIN_STEM_SUPPORT = 4;

/**
 * Analogy's lone candidate is taken only when at least this many pairs of forms of one lemma show its ending pair (Candidate.support; story mw-u2w5klk.30). Measured
 * as the rules' is, each New Testament book hidden in turn (`npm run lxx:lone-support`; docs/lxx-derivation.md, 'A lone candidate on thin support'), over the 700 words
 * whose form the other books lack, for which the rules leave nothing and analogy one candidate: right on lemma and full parsing for 73.3% of those on a support of 1,
 * 87.5% of 2, 94.2% of 3, 93.3% of 4 and 100% of 5. No support reaches the bar's 98% but 63, on 6 words; 4 is the least from which they are right at least 96% together
 * (96.0%, 337 of 351), and no support above adds half a point (the best, at 8 and 9, is 96.5%). A shortfall of two points against the rules' 98%, named for the Governor.
 */
export const LONE_MIN_ANALOGY_SUPPORT = 4;

/** Whether the candidates are one candidate on thin support (LONE_MIN_STEM_SUPPORT for an ending rule's, LONE_MIN_ANALOGY_SUPPORT for analogy's): pending with that one candidate, for the agreement check or the model. */
export const isThinLone = (all: ReadonlyArray<Pick<Candidate, 'support' | 'stemSupport' | 'analogy' | 'beside'>>): boolean => {
  const candidates = all.filter((c) => !c.beside);
  if (candidates.length !== 1) return false;
  const [c] = candidates;
  if (c.analogy) return c.support < LONE_MIN_ANALOGY_SUPPORT;
  return c.stemSupport !== undefined && c.stemSupport < LONE_MIN_STEM_SUPPORT;
};

/** Whether layer 2 settles a word with these candidates, and how sure it is; undefined when they stay for the model. A lone candidate on thin support is not settled. */
export function settleParsed(candidates: readonly Candidate[]): { analysis: Candidate; confidence: number } | undefined {
  const top = candidates[0];
  if (!top || isThinLone(candidates)) return undefined;
  if (candidates.length === 1 || top.share >= PARSER_DOMINANT) return { analysis: top, confidence: Math.round(PARSER_CONFIDENCE * top.share * 100) / 100 };
  return undefined;
}
