// src/data/paradigms/index.ts — the paradigm tables, in the order the Paradigms list shows them (docs/paradigms.md), and what his
// grammar levels make of them, as far as How much of a table takes in (the extent, src/data/grammar/extent.ts, mw-irpgqi.2). Pure: the levels come in as a lookup (listLevels' rows, or a fixture).
import { availableCount as kitAvailableCount, cellName as kitCellName, cellsOf as kitCellsOf, isAvailable as kitIsAvailable, missingNeeds as kitMissingNeeds, standingOf as kitStandingOf, type Standing } from 'learn-kit/table';
import { DEFAULT_EXTENT, type GrammarExtent } from '../grammar/extent';
import { ideasOf, ideasOfWord } from '../grammar/ladder';
import { lemmaKeyOf } from '../lemma';
import type { LadderLang } from '../grammar/ladders';
import { patternsOf } from '../grammar/patterns';
import type { Level } from '../grammar/needs';
import { ADJECTIVE_ENDINGS } from './adjectiveEndings';
import { AORIST_AND_FUTURE_PASSIVE } from './aoristAndFuturePassive';
import { ARTICLE } from './article';
import { CONTRACT_VERBS } from './contractVerbs';
import { EIMI } from './eimi';
import { FUTURE_AND_AORIST } from './futureAndAorist';
import { HEBREW_PARADIGMS } from './hebrew';
import { bareForm, ideasOf as hebrewIdeasOf, landsOn as hebrewLandsOn, tagsOf as hebrewTagsOf } from './hebrew/ideas';
import { IMPERATIVE } from './imperative';
import { INFINITIVE } from './infinitive';
import { MI_VERBS } from './miVerbs';
import { NOUN_ENDINGS } from './nounEndings';
import { OIDA } from './oida';
import { PARTICIPLE } from './participle';
import { PERFECT_AND_PLUPERFECT } from './perfectAndPluperfect';
import { PRONOUNS_DEMONSTRATIVE_RELATIVE } from './pronounsDemonstrativeRelative';
import { PRONOUNS_INTERROGATIVE_INDEFINITE } from './pronounsInterrogativeIndefinite';
import { PRONOUNS_PERSONAL } from './pronounsPersonal';
import { SECOND_AORIST } from './secondAorist';
import { SUBJUNCTIVE } from './subjunctive';
import { THIRD_DECLENSION } from './thirdDeclension';
import type { Paradigm, ParadigmCell, ParadigmColumn, ParadigmRow } from './types';
import { kitLevels, kitTable, needyCell, originalOf } from './kit';
import { VERB_ENDINGS } from './verbEndings';

export type { Paradigm, ParadigmCell, ParadigmColumn, ParadigmRow };

/** One line per table: a new table is one file here plus one line in this list. The Hebrew tables (hebrew/index.ts) follow the Greek ones. */
export const PARADIGMS: readonly Paradigm[] = [
  ARTICLE,
  NOUN_ENDINGS,
  EIMI,
  VERB_ENDINGS,
  THIRD_DECLENSION,
  ADJECTIVE_ENDINGS,
  PRONOUNS_PERSONAL,
  PRONOUNS_DEMONSTRATIVE_RELATIVE,
  PRONOUNS_INTERROGATIVE_INDEFINITE,
  FUTURE_AND_AORIST,
  AORIST_AND_FUTURE_PASSIVE,
  PERFECT_AND_PLUPERFECT,
  SECOND_AORIST,
  CONTRACT_VERBS,
  MI_VERBS,
  OIDA,
  SUBJUNCTIVE,
  IMPERATIVE,
  INFINITIVE,
  PARTICIPLE,
  ...HEBREW_PARADIGMS,
];

/** The language a table is in: Hebrew ('hbo') when its forms are, else Greek ('grc'; εἰμί's English forms are a Greek table's). */
export const languageOf = (table: Paradigm): LadderLang => (table.rows[0]?.cells.some((cell) => cell.lang === 'he') ? 'hbo' : 'grc');

/** The tables of one language, in the list's order. */
export const paradigmsIn = (lang: LadderLang): Paradigm[] => PARADIGMS.filter((table) => languageOf(table) === lang);

export const paradigmById = (id: string | undefined): Paradigm | undefined => PARADIGMS.find((p) => p.id === id);

/** Where each idea stands: a lookup by idea id; an idea it does not know is not yet. (The kit's own lookup holds the Level itself: kit.ts reads this one as that.) */
export type Levels = ReadonlyMap<string, { level: Level }>;

/** A form is his to learn once every idea it names is at the frontier or solid (the default extent); with `extent` given, whether every idea is within it (extent.ts). */
export const isAvailable = (cell: ParadigmCell, levels: Levels, extent: GrammarExtent = DEFAULT_EXTENT): boolean => kitIsAvailable(needyCell(cell), kitLevels(levels), extent);

/**
 * Where a cell stands under How much of a table (mw-irpgqi.2): `open` (within the extent and his: shown, asked), `notYet` (within Any but not his: shown, marked
 * not yet with what it needs), `outside` (his, but Solid only hides it: an empty cell), `locked` (not his and not within: a lock, as ever).
 */
export type CellStanding = Standing;

export const standingOf = (cell: ParadigmCell, levels: Levels, extent: GrammarExtent): CellStanding => kitStandingOf(needyCell(cell), kitLevels(levels), extent);

export const cellsOf = (table: Paradigm): ParadigmCell[] => kitCellsOf(kitTable(table)).map(originalOf);

/** How many cells the table shows as his under `extent` (standing `open`): the list's bar, the table's line, and (at the default) whether Review has a cell to ask. A cell the text has no form for (a word's own table, ownForms.ts) is not a form to count. */
export const availableCount = (table: Paradigm, levels: Levels, extent: GrammarExtent = DEFAULT_EXTENT): { available: number; total: number } => kitAvailableCount(kitTable(table), kitLevels(levels), extent);

/** The count as the extent says it: 'Available forms: 12 of 36'; under Any 'All 36 forms shown, 12 available'; under Solid only 'Solid forms: 12 of 36'. */
export function availableText({ available, total }: { available: number; total: number }, extent: GrammarExtent = DEFAULT_EXTENT): string {
  if (extent === 'any') return `All ${total} forms shown, ${available} available`;
  return `${extent === 'solid' ? 'Solid' : 'Available'} forms: ${available} of ${total}`;
}

/** The cell's place in plain words, for the screen reader and the tutor: 'Genitive Singular Masculine', 'Present 2nd person singular Greek'. */
export const cellName = (table: Paradigm, row: ParadigmRow, column: number): string => kitCellName(kitTable(table), { label: row.label, group: row.group, cells: [] }, column);

/** The ideas of a locked or not-yet cell that are not yet at the frontier, as the ladder's titles would say them (ids; the screen looks the titles up). */
export const missingIdeas = (cell: ParadigmCell, levels: Levels): string[] => kitMissingNeeds(needyCell(cell), kitLevels(levels));

/** The tables that teach an idea (their `ideas` name it), in the list's order: what the idea sheet links to. None for an idea no table teaches. */
export const paradigmsOf = (ideaId: string): Paradigm[] => PARADIGMS.filter((p) => p.ideas.includes(ideaId));

/**
 * The one table that holds the ending of a form with this RP code (mw-svw421.5): the table with a cell whose ideas share the most with the ideas the code names
 * (ladder.ts ideasOf); the earlier table in the list when two share as many; undefined when none shares any (a preposition, a conjunction). A code the ladder does
 * not know has none. A code names no declension and no contract or -μι verb, so a word given as `word` (its lemma, and its form for an adjective) also wants the
 * declension its lemma has (patterns.ts patternsOf), against the cell's ideas and the table's: a form of πατήρ is in The third declension, not Noun endings
 * (mw-svw421.37). Without the word only the code is weighed. In Hebrew (`lang` 'hbo', mw-gdcyf98.13) `code` is the parsing as the chapter decodes it, and only the Hebrew tables
 * with a cell the parsing lands on are weighed (hebrew/ideas.ts landsOn): the Hebrew ladder's ideas, the earlier table on a tie.
 */
export function tableFor(code: string, word?: { l: string; t?: string }, lang: LadderLang = 'grc'): Paradigm | undefined {
  // kept per code and lemma (mw-5r3p30.422): a drill asks it of every word of the passage on each of its tries
  const key = `${lang === 'hbo' ? 'hbo|' : ''}${word ? `${code}|${word.l}|${word.t ?? ''}` : code}`;
  if (tableCache.has(key)) return tableCache.get(key);
  const table = lang === 'hbo' ? findHebrewTable(code, word?.t) : findTable(code, word);
  tableCache.set(key, table);
  return table;
}

/** The ideas a code names, kept per code, however many lemmas carry it (drill-work.test.ts); undefined for a code the ladder does not know. */
function ideasOfCode(code: string): string[] | undefined {
  if (!wantedCache.has(code)) {
    try {
      wantedCache.set(code, ideasOf(code));
    } catch {
      wantedCache.set(code, undefined);
    }
  }
  return wantedCache.get(code);
}

const wantedCache = new Map<string, string[] | undefined>();
// only the declensions weigh: the other patterns (contract, -μι, the augment) belong to a verb whose other tenses, moods and voices are in the tables of those
const DECLENSIONS = ['declension-1', 'declension-2', 'declension-3'];
const tableCache = new Map<string, Paradigm | undefined>();

/** The Hebrew table whose cells a decoded parsing (and, for the article, its pointed form) lands on in the most ideas; the earlier on a tie; none for a word no Hebrew table is for. */
function findHebrewTable(parse: string, form?: string): Paradigm | undefined {
  const wanted = hebrewIdeasOf(parse);
  const tags = hebrewTagsOf(parse, form);
  let best: Paradigm | undefined;
  let bestShared = 0;
  for (const table of paradigmsIn('hbo')) {
    const shared = Math.max(0, ...cellsOf(table).filter((cell) => hebrewLandsOn(cell, wanted, tags)).map((cell) => cell.ideas.filter((id) => wanted.includes(id)).length));
    if (shared > bestShared) [best, bestShared] = [table, shared];
  }
  return best;
}

/**
 * A Hebrew word's table and the cell that is the word's own (mw-gdcyf98.13): the table tableFor(parse, word, 'hbo') names, with the cell its parsing lands on (most ideas shared, the earlier cell on a tie). The cell
 * is lit by the parsing, not by the form: a form the table does not hold (וַיְהִי in the imperfect) is lit all the same, and `holds` says whether the cell's form is the word's own (hebrewFormIn).
 */
export function paradigmOfHebrewWord(word: { t: string }, parse: string): (WordParadigm & { holds: boolean }) | undefined {
  const table = tableFor(parse, { l: '', t: word.t }, 'hbo');
  if (!table) return undefined;
  const wanted = hebrewIdeasOf(parse);
  const tags = hebrewTagsOf(parse, word.t);
  let found: { place: string; form: string; shared: number } | undefined;
  table.rows.forEach((row) =>
    row.cells.forEach((cell, c) => {
      if (!hebrewLandsOn(cell, wanted, tags)) return;
      const shared = cell.ideas.filter((id) => wanted.includes(id)).length;
      if (!found || shared > found.shared) found = { place: cellName(table, row, c), form: cell.form, shared };
    }),
  );
  return { table, ...(found ? { cell: found.place } : {}), holds: found !== undefined && bareForm(found.form) === bareForm(word.t) };
}

function findTable(code: string, word?: { l: string; t?: string }): Paradigm | undefined {
  const wanted = ideasOfCode(code);
  if (!wanted) return undefined;
  const patterns: string[] = word ? patternsOf({ l: word.l, p: code, t: word.t }).filter((id) => DECLENSIONS.includes(id)) : [];
  // the patterns a table's cells carry (a third-declension cell names declension-3); a table that names a pattern in its own `ideas` holds it whole
  const sharedWith = (ideas: readonly string[]): number => ideas.filter((id) => wanted.includes(id) || patterns.includes(id)).length;
  let best: Paradigm | undefined;
  let bestShared = 0;
  for (const table of paradigmsIn('grc')) {
    const own = table.ideas.filter((id) => patterns.includes(id));
    const shared = Math.max(0, ...cellsOf(table).map((cell) => sharedWith([...new Set([...cell.ideas, ...own])])));
    if (shared > bestShared) [best, bestShared] = [table, shared];
  }
  return best;
}

/** A word's table, and the place in it that is the word's own (mw-irpgqi.1): `cell` is the cell's name (cellName), undefined when the table holds no form of the word's parse. */
export interface WordParadigm {
  table: Paradigm;
  cell?: string;
}

// the accents and breathings go; the iota subscript (U+0345) stays, for it is part of the ending
const bare = (text: string): string => text.normalize('NFD').replace(/[\u0300-\u0344\u0346-\u036f]/g, '').normalize('NFC').toLowerCase();
/** The spellings a cell's form stands for: 'ἐστί(ν)' is ἐστί and ἐστίν; a hyphen starts an ending. */
const spellingsOf = (form: string): string[] => [form.replace(/\([^)]*\)/g, ''), form.replace(/[()]/g, '')].map(bare);

// what a parsing says of a form: its case, number, gender, person, tense, voice and mood (tense-signs is a pattern, not a tense); a deponent verb's voice is the voice its forms have
const KIND = /^(case|number|gender|person|tense|voice|mood)-/;
const kindOf = (id: string): string | undefined => (id === 'tense-signs' ? undefined : KIND.exec(id)?.[1]);
const plain = (id: string): string => id.replace(/-deponent$/, '');
/** The parsing as the tables name it: a middle or a passive verb is a form of the table's middle or passive voice. */
const asTablesSay = (wanted: readonly string[]): string[] => {
  const ids = wanted.map(plain);
  if (ids.some((id) => id === 'voice-middle' || id === 'voice-passive')) return [...ids, 'voice-middle-or-passive'];
  // a verb that is middle or passive (V-PNN, a deponent present) is in the tables' middle cells and their passive cells alike: the infinitive has both, with one form (mw-5r3p30.1003)
  return ids.includes('voice-middle-or-passive') ? [...ids, 'voice-middle', 'voice-passive'] : ids;
};

// the ideas of a table that holds the forms of particular verbs: a cell with one is for a word of those verbs alone
const OF_ITS_OWN_VERBS = ['eimi', 'contract-verbs', 'mi-verbs', 'oida'];
// the tables whose forms are those of particular words and the model of no other: a cell is the word's only when the form is the cell's own
const OF_ITS_OWN_WORDS = ['pronouns-interrogative-indefinite'];
// the pronouns of those tables that are declined like an adjective (ποῖος like ἀγαθός): their form is the adjective table's cell of the same case, number and gender (mw-5r3p30.1033)
const DECLINED_LIKE_AN_ADJECTIVE = ['ποῖος'];

/**
 * Whether a cell is where the parsing `wanted` (ideasOfWord) lands: it shares an idea of the word that is not one of those kinds (verb, noun, the article), it names nothing of case, number, gender, person, tense, voice or mood that the word has otherwise,
 * it names whatever of them the word has unless it is silent on that kind altogether (εἰμί's cells name no voice; a noun's no person), and a cell of particular verbs
 * is for the word of one of them.
 */
function lands(cell: ParadigmCell, wanted: readonly string[]): boolean {
  const mine = asTablesSay(wanted);
  const named = cell.ideas.filter((id) => kindOf(id) !== undefined);
  const wantedKinds = new Set(mine.map(kindOf));
  // it is a cell of the word's own kind of word (a verb's, a noun's, a personal pronoun's)
  if (!cell.ideas.some((id) => kindOf(id) === undefined && mine.includes(id))) return false;
  // a cell may name several of a kind as alternatives ('Masc. or fem.' names both genders): it is the word's when it names one the word has, and not when it names the kind and none of the word's
  if ([...wantedKinds].some((kind) => kind !== undefined && named.some((id) => kindOf(id) === kind) && !named.some((id) => kindOf(id) === kind && mine.includes(id)))) return false;
  if (cell.ideas.some((id) => OF_ITS_OWN_VERBS.includes(id) && !mine.includes(id))) return false;
  const kinds = new Set(named.map(kindOf));
  // a voice the word has is any of the cell's when the cell's is the middle or passive (the word's own voice and the table's are the same kind)
  return mine.every((id) => kindOf(id) === undefined || !kinds.has(kindOf(id)) || named.includes(id) || (kindOf(id) === 'voice' && named.some((n) => kindOf(n) === 'voice' && mine.includes(n))));
}

/** A cell a form lands on (`lands`): where it is, how many of the parsing's ideas it names, how long an ending the form has that the cell's hyphenated form is, and whether it is the form whole. */
export interface Hit {
  table: Paradigm;
  place: string;
  row: number;
  column: number;
  shared: number;
  suffix: number;
  whole: boolean;
}

/** Every Greek cell of `table` that the parsing `wanted` (ideasOfWord) lands on, for the form `form` (already bare). */
function hitsIn(table: Paradigm, wanted: readonly string[], form: string): Hit[] {
  return table.rows.flatMap((row, r) =>
    row.cells.flatMap((cell, c) => {
      if (cell.lang !== 'el' || !lands(cell, wanted)) return [];
      const spellings = spellingsOf(cell.form);
      // a form with a hyphen is a stem and an ending (λυσ-ομαι) or an ending alone (-ος): the longer the ending the word has, the better the cell
      const ending = spellings[0].slice(spellings[0].lastIndexOf('-') + 1);
      const suffix = cell.form.includes('-') && form.endsWith(ending) ? ending.length : 0;
      return [{ table, place: cellName(table, row, c), row: r, column: c, shared: cell.ideas.filter((id) => asTablesSay(wanted).includes(id)).length, suffix, whole: spellings.includes(form) }];
    }),
  );
}

const better = (a: Hit, b: Hit): boolean => a.shared > b.shared || (a.shared === b.shared && a.suffix > b.suffix);
/** The best of the cells a form lands on: the most of the parsing's ideas, then the longest ending, then the earlier. */
export const bestHit = (hits: readonly Hit[]): Hit | undefined => hits.reduce<Hit | undefined>((top, hit) => (top === undefined || better(hit, top) ? hit : top), undefined);
const best = bestHit;

/**
 * The cells of `table` that a form of a word (its text form, its lemma, its RP code) lands on, as the word sheet's cell is found (paradigmOfWord): the ones this
 * parsing can be. None for a code the ladder does not know. Used by the word's own forms (ownForms.ts) to put each form the text has in its cell.
 */
export function cellsLanding(table: Paradigm, word: { t: string; l: string; p: string }): Hit[] {
  try {
    return hitsIn(table, ideasOfWord(word), bare(word.t));
  } catch {
    return [];
  }
}

/** How well a form fits a cell's form as a member of the same model: a whole match is high; a hyphenated cell counts the ending the form has; else the letters the two end alike. */
export function formFit(form: string, cellForm: string): number {
  const mine = bare(form);
  const spellings = spellingsOf(cellForm);
  if (spellings.includes(mine)) return 100;
  const ending = spellings[0].slice(spellings[0].lastIndexOf('-') + 1);
  if (cellForm.includes('-')) return mine.endsWith(ending) ? ending.length : 0;
  let n = 0;
  while (n < mine.length && n < ending.length && mine[mine.length - 1 - n] === ending[ending.length - 1 - n]) n++;
  return n;
}

/**
 * The one table a tap on this word opens and the cell in it that is the word's own (mw-irpgqi.1). A table that holds the word's own form (ἀγαπῶ is in Contract
 * verbs, ἐστίν in εἰμί) wins over tableFor's table, which holds only its ending (Verb endings); else tableFor's. A cell is the word's when it lands on the word's
 * parsing (`lands`), and of those the one that names the most of the word's ideas; when two name as many, the one whose ending the word ends with (ἀληθείᾳ: -ᾳ, not -ῃ),
 * then the earlier. A word no table fits (a conjunction, a particle) has none, and a form the table does not hold (a participle in the accusative) has the table and no cell.
 */
export function paradigmOfWord(word: { t: string; l: string; p: string }): WordParadigm | undefined {
  // kept per form, lemma and code: the word sheet asks it on every draw, a drag of its handle included
  const key = `${word.t}|${word.l}|${word.p}`;
  if (!wordCache.has(key)) wordCache.set(key, findWordParadigm(word));
  return wordCache.get(key);
}

const wordCache = new Map<string, WordParadigm | undefined>();

function findWordParadigm(word: { t: string; l: string; p: string }): WordParadigm | undefined {
  let wanted: string[];
  try {
    wanted = ideasOfWord(word);
  } catch {
    return undefined;
  }
  const form = bare(word.t);
  const hitsOf = (table: Paradigm): Hit[] => hitsIn(table, wanted, form);
  const own = best(paradigmsIn('grc').flatMap(hitsOf).filter((hit) => hit.whole));
  if (own) return { table: own.table, cell: own.place };
  const table = tableFor(word.p, word);
  if (!table) return undefined;
  // tableFor weighs a parsing's case, number and gender with the rest, so the article wins for a possessive pronoun; a table that is not of the word's kind is no table of it (mw-5r3p30.996)
  if (!isOfItsKind(table, wanted)) return undefined;
  // a table of two words alone (τίς and τις) holds no model for another word: ποῖος has the interrogative's case, number and gender and is no form of τίς, so it opens the table with no cell (mw-5r3p30.1031)
  const here = best(hitsOf(table).filter((hit) => !OF_ITS_OWN_WORDS.includes(table.id) || hit.whole));
  if (here) return { table, cell: here.place };
  if (OF_ITS_OWN_WORDS.includes(table.id)) {
    // ποῖος is no form of τίς: it is an adjective's, so its cell is Adjective endings' of its case, number and gender; a form no table holds (δεῖνα) has no table, not one lit on nothing (mw-5r3p30.1033)
    const adjectives = paradigmsIn('grc').find((other) => other.id === 'adjective-endings');
    if (!adjectives || !DECLINED_LIKE_AN_ADJECTIVE.includes(lemmaKeyOf(word.l))) return undefined;
    const asAdjective = [...wanted.filter((id) => id !== 'pronoun' && id !== 'pronoun-interrogative'), 'adjective'];
    const cell = best(hitsIn(adjectives, asAdjective, form));
    return cell ? { table: adjectives, cell: cell.place } : undefined;
  }
  // tableFor weighs the ideas a parsing names and not the voice (a middle verb's table is εἰμί's): another table that holds the word's parse is its table
  const elsewhere = best(paradigmsIn('grc').filter((other) => other !== table).flatMap(hitsOf));
  if (elsewhere) return { table: elsewhere.table, cell: elsewhere.place };
  // εἰμί's table for a participle of another verb is no table of the word's: the table of the general kind with the most of its ideas
  const mine = asTablesSay(wanted);
  const bound = cellsOf(table).flatMap((cell) => cell.ideas.filter((id) => OF_ITS_OWN_VERBS.includes(id)));
  if (bound.length === 0 || bound.some((id) => mine.includes(id))) return { table };
  const near = (other: Paradigm): number =>
    Math.max(0, ...cellsOf(other).filter((cell) => !cell.ideas.some((id) => OF_ITS_OWN_VERBS.includes(id))).map((cell) => cell.ideas.filter((id) => mine.includes(id)).length));
  const closest = paradigmsIn('grc').reduce<Paradigm | undefined>((top, other) => (near(other) > (top ? near(top) : 0) ? other : top), undefined);
  const named = closest ?? table;
  return isOfItsKind(named, wanted) ? { table: named } : undefined;
}

/**
 * Whether a table is a table of the word's kind of word (a verb's, a noun's, the article's, a personal pronoun's): some cell of it names an idea of the word that is not a case, number,
 * gender, person, tense, voice or mood, as `lands` asks of a cell. The article holds every case, number and gender of a possessive pronoun and is not its table; a table that shares
 * only those is not named for the word (a word with no table of its kind has none, mw-5r3p30.996).
 */
function isOfItsKind(table: Paradigm, wanted: readonly string[]): boolean {
  const mine = asTablesSay(wanted);
  return table.ideas.some((id) => kindOf(id) === undefined && mine.includes(id)) || cellsOf(table).some((cell) => cell.ideas.some((id) => kindOf(id) === undefined && mine.includes(id)));
}
