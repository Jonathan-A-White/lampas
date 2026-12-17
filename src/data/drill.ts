// src/data/drill.ts — the pure parts of the Parsing drill: an RP code split into steps of four choices, and a round of up
// to ten words drawn from a chapter and the words he knows. Nothing here touches the store or the screen; the random
// source is passed in (mulberry32 in tests), as in quiz.ts. A step's wrong choices are near misses first (choices.ts, mw-i7xe0n.7): the value a reader
// mistakes the right one for (aorist for imperfect, middle for passive), or the same answer with one of its features changed ('plural masculine' for 'singular masculine').
import { sourceLanguage, wordParse, type Chapter } from './chapter';
import { OPTION_COUNT, choicesOf } from './choices';
import type { GrammarLevel, Word, WordState } from './db';
import type { GrammarExtent } from './grammar/extent';
import { formPasses, formTier } from './grammar/formLevel';
import { hebrewSteps, termsOf } from './hebrewDrill';
import { PARTS_OF_SPEECH, splitParse, type ParseFeature, type ParseFeatureId } from './parseCode';
import { isPlaceOf, lemmasOf, shuffle, type Random } from './quiz';
import { referenceName } from './books';

export const DRILL_SIZE = 10;
/** A round asks about this many learning words first, or all it has when it has fewer. */
const LEARNING_SHARE = 5;

/** One question about a word: 'pos', 'tense', 'case', 'number+gender' ... (the ids of its features, joined by '+'). */
export interface DrillStep {
  id: string;
  /** 'Part of speech', 'Number and gender' */
  label: string;
  right: string;
  /** four different choices, the right one among them */
  options: string[];
  /** the wrong choices that are near misses of the right one (choices.ts) */
  near?: string[];
}

/** One step of a full parsing in Review (src/data/grammar/questions.ts buildParse): the Parsing drill's step. */
export type ParseStep = DrillStep;

/** One word of the chapter to parse, with its verse so the screen can show it, and the steps to ask. */
export interface DrillQuestion {
  /** the word's key in the store: the headword he knows it by */
  lemma: string;
  /** the word as the verse has it */
  form: string;
  /** 'Romans 8:28' */
  reference: string;
  /** the book's code ('rom', '1jn'); a round kept before the chapter picker (mw-5r3p30.60) has none: it was Romans */
  book?: string;
  chapter: number;
  verse: number;
  /** 'hbo' for a Hebrew word (its verse is drawn right to left in Hebrew); absent means Greek */
  lang?: 'hbo';
  /** the words of the verse in the language of the chapter, in order; `at` is the one asked */
  words: string[];
  at: number;
  /** the RP code, 'V-PAP-DPM'; for a Hebrew word the table's code, 'V-Qal-Perf-3ms' */
  code: string;
  /** the code in words, for after the answer */
  parsing: string;
  steps: DrillStep[];
}

const NAMES: Record<ParseFeatureId, string> = {
  tense: 'tense',
  voice: 'voice',
  mood: 'mood',
  person: 'person',
  case: 'case',
  number: 'number',
  gender: 'gender',
};

const capitalised = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function listed(names: string[]): string {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** The features cut into steps. A feature with few values (number, gender, person) cannot make four choices alone, so
 * features join until the step has four values to choose from; one left over joins the step before. */
function groupFeatures(features: readonly ParseFeature[]): ParseFeature[][] {
  const groups: ParseFeature[][] = [];
  let current: ParseFeature[] = [];
  let space = 1;
  for (const f of features) {
    current.push(f);
    space *= f.choices.length;
    if (space >= OPTION_COUNT) {
      groups.push(current);
      current = [];
      space = 1;
    }
  }
  if (current.length > 0) {
    if (groups.length > 0) groups[groups.length - 1].push(...current);
    else groups.push(current);
  }
  return groups;
}

/** Every combination of the features' choices, each as its parts: ['singular', 'masculine']. */
function valuesOf(group: readonly ParseFeature[]): string[][] {
  return group.reduce<string[][]>((all, f) => all.flatMap((prefix) => f.choices.map((c) => [...prefix, c])), [[]]);
}

/** Values a reader takes for each other: forms alike (the augment of the imperfect and the aorist, the σ of the future), names alike, or one form that is both. */
const MISTAKEN: readonly [string, string][] = [
  ['aorist', 'imperfect'], ['present', 'future'], ['perfect', 'pluperfect'],
  ['middle', 'passive'], ['indicative', 'subjunctive'], ['indicative', 'imperative'], ['infinitive', 'participle'],
  ['nominative', 'vocative'], ['nominative', 'accusative'], ['genitive', 'dative'],
  ['noun', 'adjective'], ['article', 'pronoun'], ['conjunction', 'particle'], ['adverb', 'particle'],
];
const mistakenFor = (value: string): string[] => MISTAKEN.flatMap(([a, b]) => (a === value ? [b] : b === value ? [a] : []));

/** The values of a step a reader takes for the right one: one feature's value mistaken (MISTAKEN), then one feature changed to any other value. */
function nearOf(right: readonly string[], space: readonly string[][], random: Random): string[][] {
  const differ = (v: readonly string[]) => v.filter((part, i) => part !== right[i]).length;
  const one = space.filter((v) => differ(v) === 1);
  const mistaken = one.filter((v) => v.some((part, i) => part !== right[i] && mistakenFor(right[i]).includes(part)));
  // a feature alone (the tense) has only the mistaken values as near misses; a group's one-feature changes are near too
  return right.length === 1 ? mistaken : [...shuffle(mistaken, random), ...shuffle(one.filter((v) => !mistaken.includes(v)), random)];
}

function step(id: string, label: string, right: readonly string[], space: readonly string[][], random: Random): DrillStep {
  const text = (v: readonly string[]) => v.join(' ');
  const { options, near } = choicesOf({ right: text(right), near: nearOf(right, space, random).map(text), fillers: space.map(text) }, random);
  if (options.length < OPTION_COUNT) throw new Error(`Not enough choices for ${id}`);
  return { id, label, right: text(right), options, near };
}

/** The questions about one word, from its RP code: the part of speech first, then what the code goes on to say. */
export function buildSteps(code: string, random: Random): DrillStep[] {
  const { pos, features } = splitParse(code);
  const parts = PARTS_OF_SPEECH.includes(pos) ? PARTS_OF_SPEECH : [...PARTS_OF_SPEECH, pos];
  const steps = [step('pos', 'Part of speech', [pos], parts.map((p) => [p]), random)];
  for (const group of groupFeatures(features)) {
    steps.push(
      step(
        group.map((f) => f.id).join('+'),
        capitalised(listed(group.map((f) => NAMES[f.id]))),
        group.map((f) => f.value),
        valuesOf(group),
        random,
      ),
    );
  }
  return steps;
}

const nfc = (s: string) => s.normalize('NFC');

/** What tunes a round to him (mw-indx1x6.9): the grammar extent and the words the Reader's Weave settings name, his grammar levels, and the idea he is learning now. */
export interface DrillTuning {
  /** the Weave's Grammar dial: a Greek form is asked only when every idea it needs is within it (formPasses; a Hebrew chapter is not held to it) */
  extent: GrammarExtent;
  /** the words asked: the Weave's Words ('solid' only the solid ones; 'solid+learning', and Off, the solid and the learning) */
  words: 'solid' | 'solid+learning';
  levels: ReadonlyMap<string, GrammarLevel>;
  /** the idea of the Goal screen's 'Learning now'; forms that use it come first */
  learning?: string;
}

/** The states of the words a round may ask. */
const statesOf = (words: DrillTuning['words']): readonly WordState[] => (words === 'solid' ? ['solid'] : ['solid', 'learning']);

interface Candidate {
  word: Word;
  verse: number;
  at: number;
  code: string;
  /** whether the code says more than its part of speech */
  parsable: boolean;
}

/** The places in the chapter where a word he knows stands, each place claimed by one word. A Hebrew chapter's places are those of his Hebrew words with a parsing, a Greek chapter's those of his Greek ones. */
export function candidatesOf(chapter: Chapter, words: readonly Word[], fits?: (code: string) => boolean, known: readonly Word[] = words): Candidate[] {
  const hebrew = sourceLanguage(chapter) === 'hbo';
  // `known` is all his words of the language, not only those the Weave's Words keeps: a plural pronoun that is only learning still keeps its forms from the singular (mw-indx1x6.115)
  const headwords = new Set(known.map((w) => nfc(w.lemma)));
  const claimed = new Set<string>();
  const found: Candidate[] = [];
  for (const word of words.filter((w) => w.state !== 'dropped')) {
    const others = new Set(headwords);
    others.delete(nfc(word.lemma));
    const own = { ...word, lemmas: [word.lemma, ...word.lemmas] };
    const lemmas = lemmasOf(own, others);
    for (const v of chapter.verses) {
      v.g.forEach((g, at) => {
        const key = `${v.n}:${at}`;
        if (claimed.has(key) || !isPlaceOf(g, own, lemmas, others, v.g.slice(0, at))) return;
        if (fits && !fits(g.p)) return;
        // a Hebrew word is parsed from the chapter's plain words for its code; one the chapter gives none cannot be drilled
        if (hebrew && termsOf(wordParse(chapter, g)).length === 0) return;
        claimed.add(key);
        found.push({ word, verse: v.n, at, code: g.p, parsable: hebrew ? termsOf(wordParse(chapter, g)).length > 1 : splitParse(g.p).features.length > 0 });
      });
    }
  }
  return found;
}

/** One place per word, in the order given. */
function onePerWord(order: readonly Word[], byWord: ReadonlyMap<string, Candidate[]>, random: Random): Candidate[] {
  return order.flatMap((w) => {
    const places = byWord.get(w.lemma) ?? [];
    return places.length > 0 ? [places[Math.floor(random() * places.length)]] : [];
  });
}

/**
 * Draws a round from `chapter`: up to `size` places where a word he knows (solid or learning) stands, ten different words
 * when he has them, five learning ones first. Words that are only their part of speech (a particle, a preposition)
 * come after every word with more to parse, and only when the round would be short without them.
 */
export function drawDrill(chapter: Chapter, allWords: readonly Word[], random: Random, size = DRILL_SIZE, tuning?: DrillTuning): DrillQuestion[] {
  const hebrew = sourceLanguage(chapter) === 'hbo';
  // a chapter is drilled on the words of its own language (a word stored with no language is Greek)
  const states = tuning ? statesOf(tuning.words) : undefined;
  const ofLanguage = allWords.filter((w) => (w.lang ?? 'grc') === (hebrew ? 'hbo' : 'grc'));
  const words = ofLanguage.filter((w) => !states || states.includes(w.state));
  const fits = tuning && !hebrew ? (code: string) => formPasses(code, tuning.levels, tuning.extent) : undefined;
  const all = candidatesOf(chapter, words, fits, ofLanguage);
  if (tuning) return tunedRound(chapter, all, tuning, random, size);
  const group = (list: Candidate[]) => {
    const byWord = new Map<string, Candidate[]>();
    for (const c of list) byWord.set(c.word.lemma, [...(byWord.get(c.word.lemma) ?? []), c]);
    return byWord;
  };
  const parsable = group(all.filter((c) => c.parsable));
  const plain = group(all.filter((c) => !c.parsable));
  const wordsOf = (byWord: ReadonlyMap<string, Candidate[]>, state: Word['state']) =>
    shuffle([...byWord.values()].map((places) => places[0].word).filter((w) => w.state === state), random);

  const learning = wordsOf(parsable, 'learning');
  const solid = wordsOf(parsable, 'solid');
  const first = onePerWord([...learning.slice(0, LEARNING_SHARE), ...solid, ...learning.slice(LEARNING_SHARE)], parsable, random);
  const again = shuffle(all.filter((c) => c.parsable && !first.includes(c)), random);
  const rest = shuffle(onePerWord([...plain.values()].map((places) => places[0].word), plain, random), random);
  const more = shuffle(all.filter((c) => !c.parsable && !rest.includes(c)), random);

  return shuffle([...first, ...again, ...rest, ...more].slice(0, size), random).map((c) => questionOf(chapter, c, random));
}

/** A tuned round (mw-indx1x6.9): the same places as the plain round, but in the order of how near each form is to what he is learning (formTier): the forms
 * of the idea he learns now, then those with a frontier idea, then the solid ones. Within a tier the learning words come first; the order is kept, not shuffled. */
function tunedRound(chapter: Chapter, all: readonly Candidate[], tuning: DrillTuning, random: Random, size: number): DrillQuestion[] {
  const hebrew = sourceLanguage(chapter) === 'hbo';
  const tierOf = (c: Candidate) => (hebrew ? 2 : formTier(c.code, tuning.levels, tuning.learning));
  const ranked = (list: readonly Candidate[]) =>
    shuffle(list, random)
      .map((c, i) => ({ c, i }))
      .sort((a, b) => tierOf(a.c) - tierOf(b.c) || Number(b.c.word.state === 'learning') - Number(a.c.word.state === 'learning') || a.i - b.i)
      .map(({ c }) => c);
  // one place per word, its nearest to what he learns; the words then in order of that place
  const onePlaces = (list: readonly Candidate[]): Candidate[] => {
    const seen = new Set<string>();
    return ranked(list).filter((c) => !seen.has(c.word.lemma) && (seen.add(c.word.lemma), true));
  };
  const parsable = all.filter((c) => c.parsable);
  const plain = all.filter((c) => !c.parsable);
  const first = onePlaces(parsable);
  const rest = onePlaces(plain);
  const again = ranked(parsable.filter((c) => !first.includes(c)));
  const more = ranked(plain.filter((c) => !rest.includes(c)));
  return [...first, ...again, ...rest, ...more].slice(0, size).map((c) => questionOf(chapter, c, random));
}

function questionOf(chapter: Chapter, c: Candidate, random: Random): DrillQuestion {
  const hebrew = sourceLanguage(chapter) === 'hbo';
  const verse = chapter.verses.find((v) => v.n === c.verse);
  if (!verse) throw new Error(`No verse ${c.verse}`);
  const g = verse.g[c.at];
  return {
    lemma: c.word.lemma,
    ...(hebrew ? { lang: 'hbo' as const } : {}),
    form: g.t,
    reference: `${referenceName(chapter.book)} ${chapter.chapter}:${verse.n}`,
    book: chapter.code,
    chapter: chapter.chapter,
    verse: verse.n,
    words: verse.g.map((w) => w.t),
    at: c.at,
    code: c.code,
    parsing: wordParse(chapter, g),
    steps: hebrew ? hebrewSteps(wordParse(chapter, g), random) : buildSteps(c.code, random),
  };
}
