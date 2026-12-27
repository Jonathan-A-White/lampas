// scripts/lxx/align.ts — npm run lxx:align [-- --out <dir>] [--no-morpheus] [--build <n>] [--force] (story mw-u2w5klk.274.1; docs/lxx-align.md)
// Cuts Brenton's verse (LXX2012, one chunk a verse as the build makes it) into English chunks aligned to the Greek words of Swete's verse, the shape the Hebrew weave reads
// (src/data/chapter.ts EnglishChunk, src/data/weave.ts), deterministically and with no model: the lexicon's gloss of a word's lemma, a proper name's transliteration, and a function word's place.
// Each Greek word is paired with at most one English word and each English word with at most one Greek word. The pairs are the heaviest chain that keeps the two verses' order (the
// LXX is translated word for word, so Brenton's order follows Swete's), found by dynamic programming; the English between pairs stays in a remainder chunk. A chunk is one paired English word:
//   { t, g: [the Greek word], s?, c: its confidence 0 to 1, y: 'align' }       an aligned chunk; the paired word's `e` is the chunk's position
//   { t, g: [], s?, y: 'align?' }                                              a run of English words the aligner could not pair, for the model pass; the Greek words with no `e` are the ones it has to place
// The chunks, joined by a space, are Brenton's whole verse, and no Greek word is dropped: one with no `e` has no English yet. `lxx:ship` aligns every chapter it ships (ship.ts);
// `lxx:align` runs that ship into a directory (default a temporary one) and writes the aligned share of each chapter into the file of its book, docs/lxx-align/<code>.txt (mw-u2w5klk.349.73). PROVISIONAL, Governor to confirm: the shape, `c`, `y`.
// The model pass (align-choose.ts, mw-u2w5klk.274.2) then replaces each remainder by chunks `{ t, g, s?, c, y: 'model' }` where a Builder session has cut it (data/lxx/align); alignChapter applies its rows.
// Then, in a chapter that has rows, the English 'Lord', 'lord' and 'master' each take the κύριος word that renders them (settleLords, mw-u2w5klk.349.27).
// Last, the words Brenton supplies for a verb ('Let there', 'there', 'he', 'it') join the chunk of the verb after them ('Let there be'), so a tap on them finds the Greek (mw-u2w5klk.274.9).
// No network beyond what the ship fetches; no paid API is called.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Chapter, EnglishChunk, GreekWord, Verse } from '../../src/data/chapter';
import { applyFixes, applyModel, OK_RUN, type ModelRow } from './align-choose';
import { MAPPING_VERSION, mappingLine, morpheusLine, refuseOlderMapping, refuseOtherCaches } from './morpheus';
import type { ShipOptions } from './ship';
import { requireSources } from './sources';

/** Where the aligned share of each book's chapters is written, one file a book (mw-u2w5klk.349.73): docs/lxx-align/<code>.txt. Not .md: CLAUDE.md names every .md under docs/. */
export const ALIGN_REPORT_DIR = join('docs', 'lxx-align');
export const alignReportFile = (code: string, dir: string = ALIGN_REPORT_DIR): string => join(dir, `${code.toLowerCase()}.txt`);

/** A chunk at or above this confidence is "sure" in the report: a gloss or a name that matched, not a guess by place. */
export const SURE = 0.6;

// ---------------------------------------------------------------- the English

/** The English words that carry no meaning of their own to pair a Greek content word with: the residual pass by place never pairs one of them. */
export const FUNCTION_ENGLISH = new Set(
  ('the a an and of in on upon to from by with for into over under before after at that this these those it he she they we you i his her their its my our your thy thou thee thine him them me us ' +
    'was were is are be been am but or nor so then there which who whom whose not no as if out up down all also yea even thus now ye unto shall will may let hath have has had do did does').split(' '),
);

const IRREGULAR: Readonly<Record<string, string>> = {
  made: 'make', saw: 'see', seen: 'see', said: 'say', gave: 'give', given: 'give', took: 'take', taken: 'take', came: 'come', went: 'go', gone: 'go', did: 'do', done: 'do', had: 'have', has: 'have',
  begot: 'beget', begat: 'beget', brought: 'bring', stood: 'stand', sat: 'sit', ate: 'eat', eaten: 'eat', knew: 'know', known: 'know', spoke: 'speak', spoken: 'speak', heard: 'hear', found: 'find',
  told: 'tell', wrote: 'write', written: 'write', fell: 'fall', fallen: 'fall', rose: 'rise', risen: 'rise', ran: 'run', sent: 'send', lay: 'lie', laid: 'lay', bore: 'bear', born: 'bear', borne: 'bear',
  died: 'die', dying: 'die', was: 'be', were: 'be', is: 'be', are: 'be', been: 'be', men: 'man', women: 'woman', children: 'child', feet: 'foot', slew: 'slay', slain: 'slay', drew: 'draw', flew: 'fly',
  led: 'lead', left: 'leave', lost: 'lose', met: 'meet', paid: 'pay', sold: 'sell', set: 'set', shut: 'shut', slept: 'sleep', smote: 'smite', smitten: 'smite', sought: 'seek', swore: 'swear', sworn: 'swear',
  thought: 'think', threw: 'throw', thrown: 'throw', understood: 'understand', woke: 'wake', wept: 'weep', won: 'win', bound: 'bind', built: 'build', bought: 'buy', caught: 'catch', chose: 'choose', chosen: 'choose',
  dwelt: 'dwell', fed: 'feed', fought: 'fight', gat: 'get', got: 'get', grew: 'grow', grown: 'grow', hid: 'hide', hidden: 'hide', kept: 'keep', lent: 'lend', rent: 'rend', rode: 'ride', rang: 'ring', spake: 'speak',
  stole: 'steal', struck: 'strike', taught: 'teach', tore: 'tear', wore: 'wear', woken: 'wake',
};

/** The letters of an English word, lower case, with the apostrophe-s and the marks gone: 'Cain’s,' is 'cain'. */
export function lettersOf(token: string): string {
  return token
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['’]s\b/g, '')
    .replace(/[^a-z]/g, '');
}

/** A crude stem: the irregular verbs by table, then the endings -ies, -ied, -ing, -ed, -es, -s, -ly and a final -e come off. 'made' and 'make' are 'mak'; 'waters' and 'water' are 'water'. */
export function stemOf(letters: string): string {
  let w = IRREGULAR[letters] ?? letters;
  if (w.length > 4 && w.endsWith('ies')) w = `${w.slice(0, -3)}y`;
  else if (w.length > 4 && w.endsWith('ied')) w = `${w.slice(0, -3)}y`;
  else if (w.length > 5 && w.endsWith('ing')) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith('ed')) w = w.slice(0, -2);
  else if (w.length > 4 && /(ch|sh|ss|x|z)es$/.test(w)) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
  if (w.length > 4 && w.endsWith('ly')) w = w.slice(0, -2);
  if (w.length > 3 && w.endsWith('e')) w = w.slice(0, -1);
  return w;
}

/** How well two stems are the same word: 1 for equal, 0.75 when the shorter (4 letters or more) begins the longer, else 0. */
function stemMatch(a: string, b: string): number {
  if (a === b) return 1;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  return short.length >= 4 && long.startsWith(short) ? 0.75 : 0;
}

/** The English words a lexicon gloss offers for a lemma, as stems: 'to do, make' is do, make; 'a human' is human. */
const GLOSS_NOISE = new Set(['to', 'a', 'an', 'one', 'ones', 'someone', 'something', 'somebody', 'oneself', 'of', 'be', 'in', 'on']);
export function glossStems(gloss: string): string[] {
  const out = new Set<string>();
  for (const alt of gloss.replace(/\([^)]*\)/g, '').split(/[/,;]/)) {
    const words = alt.split(/\s+/).map(lettersOf).filter(Boolean);
    const kept = words.filter((w) => !GLOSS_NOISE.has(w));
    for (const w of kept.length > 0 ? kept : words) out.add(stemOf(w));
  }
  return [...out];
}

/**
 * The English words that Brenton renders a common Greek lemma by, for the ones a lexicon's gloss does not say: a preposition's ('between' for ἀνά, whose gloss is 'each'), a conjunction's, a negative's, a pronoun's,
 * and the verbs and nouns of the commonest lemmas whose forms the gloss cannot match ('saw' for εἴδω, 'perceive'). A function word pairs by it at a low confidence (the same English word stands for several of them), a content word at a likely one.
 */
const CURATED_TABLE: Readonly<Record<string, string>> = {
  'ἐν': 'in among with by', 'εἰς': 'into to unto in for', 'ἐπί': 'upon on over to against', 'ἀπό': 'from of', 'ἐκ': 'of from out', 'διά': 'through by because for', 'κατά': 'according after against by upon down',
  'πρός': 'to unto toward with', 'μετά': 'with after', 'περί': 'about concerning of', 'ὑπό': 'by under', 'ὑπέρ': 'above for over beyond', 'ἀνά': 'between among', 'παρά': 'beside by from with',
  'σύν': 'with', 'ἀντί': 'for instead', 'πρό': 'before', 'ἐπάνω': 'above over upon', 'ἕως': 'until to', 'ὑποκάτω': 'under',
  'δέ': 'and but now then yet', 'ἀλλά': 'but yet', 'γάρ': 'for because', 'ὅτι': 'that because for', 'ἵνα': 'that', 'ἤ': 'or than', 'οὐ': 'not no', 'οὐκ': 'not no', 'οὐχ': 'not no', 'μή': 'not no lest',
  'οὕτω, οὕτως': 'so thus', 'οὗτος': 'this these', 'ἐκεῖνος': 'that those', 'ὅς, ἥ': 'which who whom whose that', 'ὅς': 'which who whom whose that', 'αὐτός': 'he him his she her it its they them their themselves',
  'γίνομαι': 'be was were become became come came', 'ἔρχομαι': 'come came go went', 'λέγω': 'say said speak spake', 'ἔπω, ἐρῶ, εἶπον': 'say said spake speak', 'ποιέω': 'make made do did', 'δίδωμι': 'give gave given',
  'λαμβάνω': 'take took receive received', 'ἔχω': 'have had hold', 'οἶδα': 'know knew', 'γινώσκω': 'know knew', 'ἀκούω': 'hear heard', 'ὁράω': 'see saw seen behold', 'εἴδω': 'see saw seen behold',
  'καλέω': 'call called name named', 'τίθημι': 'put set lay', 'ἀποστέλλω': 'send sent', 'ἐξέρχομαι': 'go went come came forth out', 'εἰσέρχομαι': 'go went enter entered come came', 'ἀναβαίνω': 'go went up',
  'καταβαίνω': 'go went down', 'ἵστημι': 'stand stood set', 'τίκτω': 'bear bore beget begat', 'γεννάω': 'beget begat bear bore', 'ἀποθνήσκω': 'die died', 'ζάω': 'live lived', 'ἐσθίω': 'eat ate', 'πίνω': 'drink drank',
  'ἀπέρχομαι': 'go went depart departed', 'ἐξάγω': 'bring brought lead led forth', 'συνάγω': 'gather gathered', 'διαχωρίζω': 'divide divided separate', 'ἰδού': 'behold lo', 'υἱός': 'son sons', 'πατήρ': 'father fathers',
  'κύριος': 'lord', 'βασιλεύς': 'king', 'λαός': 'people', 'ἄνθρωπος': 'man men human', 'ἡμέρα': 'day days', 'νύξ': 'night', 'μέσος': 'between midst middle', 'ὕδωρ, ὕδατος': 'water waters',
  'ἐγώ': 'i me my', 'σύ': 'thou thee thy you your', 'ἡμεῖς': 'we us our', 'ὑμεῖς': 'ye you your', 'ἑαυτοῦ': 'himself herself themselves their his her',
};
const CURATED = new Map(Object.entries(CURATED_TABLE).map(([lemma, words]) => [lemma.normalize('NFC'), new Set(words.split(' ').map((w) => stemOf(w)))]));

/** Whether the curated table says Brenton renders the lemma by an English word of this stem (align-suspect.ts reads it to judge a pair by place). */
export const curatedRenders = (lemma: string, stem: string): boolean => CURATED.get(lemma.normalize('NFC'))?.has(stem) ?? false;

// ---------------------------------------------------------------- names

/**
 * A name's sounds, spelled so that Greek and English can meet: the SBL transliteration's macrons go, c, q and ch are k, ph is f, th is t, j and y are i, w and ou are u, a double letter is one, and every vowel is
 * 'a' (a run of vowels one): 'Iakōb' and 'Jacob' are both 'akab', 'Mōusēs' and 'Moses' both 'masas'.
 */
export function soundsOf(name: string): string {
  return lettersOf(name)
    .replace(/ou/g, 'u')
    .replace(/ph/g, 'f')
    .replace(/th/g, 't')
    .replace(/ch/g, 'k')
    .replace(/[cq]/g, 'k')
    .replace(/[jy]/g, 'i')
    .replace(/w/g, 'u')
    .replace(/(.)\1+/g, '$1')
    .replace(/[aeiou]+/g, 'a')
    .replace(/^a|a$/g, '');
}

/** The distance between two strings as a share of the longer, 1 for the same and 0 for nothing in common (Levenshtein). */
function similarity(a: string, b: string): number {
  if (a === b) return 1;
  const longest = Math.max(a.length, b.length);
  if (longest === 0) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = row;
  }
  return 1 - prev[b.length] / longest;
}

/** How like a Greek name's transliteration an English word is (0 to 1); the Greek ending -s, -n is not counted against it. */
export function nameSimilarity(translit: string, english: string): number {
  const a = soundsOf(translit);
  const b = soundsOf(english);
  const trim = (s: string): string => (s.length > 3 ? s.replace(/[sn]$/, '') : s);
  return Math.max(similarity(a, b), similarity(trim(a), trim(b)));
}

// ---------------------------------------------------------------- the pronouns

/**
 * The pronoun-agreement table (mw-u2w5klk.349.207): each English personal pronoun, with the person it stands for, the cases of the Greek pronoun it may render, and its number (absent for 'you', which is either).
 * The subject pronouns (he, she, they, I, thou, we, ye) render a nominative; the possessives (his, its, their, my, thy, our, your) a genitive or a possessive adjective, and mine and thine ('shall be mine', ἐμοί) a genitive or a dative; the object pronouns
 * (him, them, me, thee, us) any case but the nominative ('heard him' is a genitive, 'gave him' a dative, 'took him' an accusative); 'her' is a possessive or an object, so any case but the nominative;
 * 'it' is a subject or an object, so any case but the genitive ('its' has that).
 */
const OBLIQUE = 'GDA';
const PRONOUN_TABLE: Readonly<Record<string, { person: 1 | 2 | 3; cases: string; number?: 'S' | 'P' }>> = {
  he: { person: 3, cases: 'N', number: 'S' }, she: { person: 3, cases: 'N', number: 'S' }, it: { person: 3, cases: 'NDA', number: 'S' }, they: { person: 3, cases: 'N', number: 'P' },
  his: { person: 3, cases: 'G', number: 'S' }, its: { person: 3, cases: 'G', number: 'S' }, their: { person: 3, cases: 'G', number: 'P' },
  her: { person: 3, cases: OBLIQUE, number: 'S' }, him: { person: 3, cases: OBLIQUE, number: 'S' }, them: { person: 3, cases: OBLIQUE, number: 'P' },
  i: { person: 1, cases: 'N', number: 'S' }, me: { person: 1, cases: OBLIQUE, number: 'S' }, my: { person: 1, cases: 'G', number: 'S' }, mine: { person: 1, cases: 'GD', number: 'S' },
  we: { person: 1, cases: 'N', number: 'P' }, us: { person: 1, cases: OBLIQUE, number: 'P' }, our: { person: 1, cases: 'G', number: 'P' },
  thou: { person: 2, cases: 'N', number: 'S' }, thee: { person: 2, cases: OBLIQUE, number: 'S' }, thy: { person: 2, cases: 'G', number: 'S' }, thine: { person: 2, cases: 'GD', number: 'S' },
  ye: { person: 2, cases: 'N', number: 'P' }, you: { person: 2, cases: 'NGDA' }, your: { person: 2, cases: 'G' },
  // the possessives that stand alone ('shall be ours', ἡμῖν): a genitive or a dative, as mine and thine
  ours: { person: 1, cases: 'GD', number: 'P' }, yours: { person: 2, cases: 'GD' }, hers: { person: 3, cases: 'GD', number: 'S' }, theirs: { person: 3, cases: 'GD', number: 'P' },
};

/**
 * The gender of the Greek a singular English pronoun cannot render (mw-u2w5klk.349.226): 'he', 'his' and 'him' never stand for a feminine word, 'she', 'her' and 'hers' never for a masculine one. A neuter Greek word is let by either,
 * because Brenton's English follows the person and the Greek the noun's gender; 'it', 'its' and the plurals are judged by case and number alone.
 */
const NOT_GENDER: Readonly<Record<string, 'M' | 'F'>> = { he: 'F', his: 'F', him: 'F', she: 'M', her: 'M', hers: 'M' };

/** Brenton's "our's", "your's", "her's", "their's" are the standing-alone possessives (ours, yours, hers, theirs), not 'our', 'your' ... with a 's to drop: the pronoun the table judges is the standing-alone one. */
const ABSOLUTE_POSSESSIVE = /^(our|your|her|their)['’]s\W*$/i;

/** Whether the letters of an English word are a personal pronoun of the table. */
export const isPronounWord = (letters: string): boolean => PRONOUN_TABLE[letters] !== undefined;

/**
 * Whether an English word may stand for a Greek word, as far as the personal pronouns go: an English pronoun of the table fits only a Greek personal pronoun (P-GSM, P-1GS, P-2NP) or possessive adjective
 * (S-1SGSN, read as the genitive of its person and number) of its person, case and number; `before`, the parse of the Greek word before it, lets 'it' after a preposition take a genitive and a subject pronoun after an infinitive take an accusative. An English word that is no pronoun of the table ('himself'), or a Greek word that is no personal pronoun, is not the table's to judge and fits.
 */
export function pronounFits(parse: string, english: string, before?: string): boolean {
  const row = PRONOUN_TABLE[english];
  if (!row) return true;
  const personal = /^P-(?:([12])([NGDA])([SP])|([NGDA])([SP])[MFN])$/.exec(parse);
  // the data tags ἐμοῦ, σοῦ, ἡμῶν, ὑμῶν as possessive adjectives (S-1SGSN): the genitive of the pronoun of that person and number, 'my' as well as 'me' ('between me')
  const possessive = /^S-([123])([SP])[NGDA][SP][MFN]$/.exec(parse);
  if (possessive) return row.person === Number(possessive[1]) && row.cases.includes('G') && (row.number === undefined || row.number === possessive[2]);
  if (!personal) return true;
  const person = personal[1] ? Number(personal[1]) : 3;
  const grammatical = personal[2] ?? personal[4];
  const number = personal[3] ?? personal[5];
  const gender = personal[4] ? parse.slice(-1) : undefined;
  if (gender !== undefined && NOT_GENDER[english] === gender) return false;
  // what the Greek word before it makes of the case (the model pass's chunks only, see settlePronouns): 'it' is the object of a preposition ('burn on it', ἐπ᾽ αὐτοῦ, Lev 6:9), which governs the genitive as often as
  // the dative or accusative; a subject pronoun is the accusative subject of the infinitive before it ('because they pursued', ἕνεκα τοῦ διῶξαι αὐτούς, Amo 1:11)
  let cases = row.cases;
  if (before === 'PREP' && english === 'it') cases += 'G';
  if (before !== undefined && /^V-[0-9A-Z]*N$/.test(before) && row.cases === 'N') cases += 'A';
  return row.person === person && cases.includes(grammatical) && (row.number === undefined || row.number === number);
}

// ---------------------------------------------------------------- the pairing

type Kind = 'article' | 'name' | 'content' | 'function';

const isName = (lemma: string): boolean => /^\p{Lu}/u.test(lemma.normalize('NFC'));

function kindOf(word: GreekWord): Kind {
  if (word.p.startsWith('T-')) return 'article';
  if (/^(N|A|V)-/.test(word.p) || word.p === 'ADV') return isName(word.l) && word.p.startsWith('N-') ? 'name' : 'content';
  return 'function';
}

interface Token {
  /** the word as Brenton has it, with its punctuation */
  text: string;
  letters: string;
  stem: string;
  supplied: boolean;
  capital: boolean;
}

interface Pair {
  g: number;
  t: number;
  c: number;
}

/** The two decimals a confidence is written with. */
const round2 = (x: number): number => Math.round(x * 100) / 100;

/** The confidence of pairing Greek word `word` (with the stems of its lemma's gloss) to an English token, 0 when they do not pair. */
function confidence(word: GreekWord, kind: Kind, stems: readonly string[], token: Token): number {
  if (token.letters === '') return 0;
  if (kind === 'article') return token.letters === 'the' ? 0.55 : 0;
  if (kind === 'name') {
    if (!token.capital) return 0;
    const sim = nameSimilarity(word.tr, token.letters);
    return sim >= 0.7 ? round2(0.9 * sim) : 0;
  }
  let best = 0;
  for (const stem of stems) best = Math.max(best, stemMatch(stem, token.stem));
  const curated = CURATED.get(word.l.normalize('NFC'))?.has(token.stem) ?? false;
  // a function word's gloss must be the whole English word ('and', 'in'); a content word may be a form of it ('made' for 'make')
  if (kind === 'function') return best === 1 ? 0.7 : curated ? 0.5 : 0;
  if (best === 1) return 0.85;
  if (curated) return 0.8;
  return best === 0 ? 0 : 0.65;
}

/** The heaviest chain of pairs that keeps the order of both verses; ties go to the earlier Greek word. `weight` is 0 where two words do not pair. */
function heaviestChain(n: number, m: number, weight: (i: number, j: number) => number): Array<[number, number]> {
  const best: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  const w: number[][] = Array.from({ length: n }, (_, i) => Array.from({ length: m }, (_, j) => weight(i, j)));
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const diagonal = w[i - 1][j - 1] > 0 ? best[i - 1][j - 1] + w[i - 1][j - 1] : -1;
      best[i][j] = Math.max(best[i - 1][j], best[i][j - 1], diagonal);
    }
  }
  const chain: Array<[number, number]> = [];
  let i = n;
  let j = m;
  while (i > 0 && j > 0) {
    if (w[i - 1][j - 1] > 0 && best[i][j] === best[i - 1][j - 1] + w[i - 1][j - 1]) {
      chain.push([i - 1, j - 1]);
      i--;
      j--;
    } else if (best[i][j] === best[i - 1][j]) i--;
    else j--;
  }
  return chain.reverse();
}

/** The English words that begin a noun phrase or a prepositional phrase, never a verb ('the tabernacle', 'their forces', 'of Levi'): the word right after one of them is no verb of Brenton's. */
const BEFORE_NOUN = new Set([
  'the', 'a', 'an', 'this', 'these', 'those', 'their', 'his', 'her', 'its', 'my', 'thy', 'our', 'your', 'every', 'each', 'any', 'some',
  'of', 'in', 'on', 'upon', 'from', 'with', 'by', 'for', 'at', 'into', 'unto', 'over', 'under', 'among', 'between', 'through', 'against',
]);

/** Nouns that end -ing and are no verb's form: 'the evening' (Zephaniah 2:7) is no English of καταλύσουσιν. */
const NOUNS_IN_ING = new Set(['morning', 'evening', 'thing', 'nothing', 'something', 'anything', 'everything', 'offspring', 'spring', 'string', 'sling', 'ceiling']);

/** An adverb of direction, never a verb: 'upwards.', 'afterward', 'toward', 'onward,' (not 'reward' nor 'steward'). */
const DIRECTION = /^(?:up|down|back|for|on|after|to|in|out|home|heaven|east|west|north|south|sea|hither|thither|side)wards?$/;

/** Whether a Greek parse is a finite verb or an infinitive, a verb word whose English must be a verb: 'V-PAN', 'V-FAI-3P', 'V-2AAM-3S'. A participle (V-RPP-NPM) is often a noun or an adjective in English ('the stranger', 'numbered') and is none of them. */
const verbWord = (parse: string): boolean => /^V-[0-9A-Z]*[IMSON](?:-[123][SP])?$/.test(parse);

/**
 * Whether the English word at `j` may be the English of the Greek word with this parse, as far as the parts of speech go (mw-u2w5klk.349.264; the pass by place gave the one English word of a gap to the one Greek word
 * of it, so 'tabernacle,' held ἐξαίρειν, 'forces.' ἐξαροῦσιν and 'upwards.' ἐπισκέψασθε): a Greek word that is no finite verb nor infinitive fits any word. One that is fits a word that ends -ed or -ing (not 'evening' nor another of NOUNS_IN_ING), and any other
 * word unless it cannot be a verb: it comes right after a word that begins a noun phrase and does not end a clause (the 'tabernacle,' of 'the tabernacle,', the 'forces.' of 'their forces.'; not the 'Give' of
 * 'to her, Give') or it is an adverb of direction ('upwards.', 'downward'; not 'reward').
 */
function verbFits(parse: string, tokens: readonly Token[], j: number): boolean {
  if (!verbWord(parse)) return true;
  const { letters } = tokens[j];
  if (letters.length > 4 && /(ed|ing)$/.test(letters) && !NOUNS_IN_ING.has(letters)) return true;
  if (DIRECTION.test(letters)) return false;
  if (j === 0) return true;
  // a word that ends a clause opens no noun phrase after it: the object 'her' of 'said to her, Give me to drink' (Gen 24:45) is followed by a verb
  const before = tokens[j - 1];
  return !BEFORE_NOUN.has(before.letters) || /[,;:.?!][’”'")\]]*$/.test(before.text);
}

/** The confidence of a word the gloss did not pair but whose place did: the one Greek content word and the one English content word between the same two pairs. */
const BY_PLACE = [0, 0.4, 0.35, 0.3];

function tokensOf(text: string, supplied: readonly number[]): Token[] {
  const marked = new Set(supplied);
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((raw, i) => {
      const letters = lettersOf(raw);
      return { text: raw, letters, stem: stemOf(letters), supplied: marked.has(i), capital: /^[“‘"'([]*\p{Lu}/u.test(raw) };
    });
}

export interface VerseShare {
  /** the English words of the verse, and those a chunk of Greek holds */
  tokens: number;
  pairedTokens: number;
  /** the Greek words, those with an English chunk, and those at a confidence of SURE or more */
  words: number;
  paired: number;
  sure: number;
}

/** Whether the Greek word at `g` is an article right before an infinitive, in any case: the article of an articular infinitive ('in the pitching', ἐν τῷ παρεμβάλλειν; 'of the going', τοῦ πορεύεσθαι; 'after the death', μετὰ τὸ ἀποθανεῖν, mw-u2w5klk.349.414). */
const articularInfinitive = (words: readonly GreekWord[], g: number): boolean => /^T-[NGDA]S[MFN]$/.test(words[g].p) && /^V-[0-9A-Z]*N$/.test(words[g + 1]?.p ?? '');

/**
 * Aligns one verse: the English of its one chunk is cut into chunks, one for each English word paired to a Greek word, and one for each run of the English left over. A verse that has no
 * English, or that is already cut, is given back as it is.
 */
export function alignVerse(verse: Verse, gloss: (lemma: string) => string): { verse: Verse; share: VerseShare } {
  const words = verse.g.length;
  const single = verse.e.length === 1 && verse.e[0].y === undefined ? verse.e[0] : undefined;
  // a 'whole' chunk (the Song of the Three) waits for its pairing pass: its Greek words count as unpaired
  if (!single) return { verse, share: { tokens: 0, pairedTokens: 0, words, paired: verse.e[0]?.y === 'whole' ? 0 : verse.g.filter((w) => w.e !== undefined).length, sure: 0 } };
  const tokens = tokensOf(single.t, Array.isArray(single.s) ? single.s : []);
  const n = verse.g.length;
  const m = tokens.length;
  const kinds = verse.g.map(kindOf);
  // the lexicon's gloss of κύριος is 'lord, God', so 'God' paired to a κύριος word as readily as to θεός, and the place bonus took the nearer (mw-u2w5klk.349.94): 'God' is θεός's own word first, so a κύριος word
  // does not say it where the verse has a θεός word for each 'God' of its English
  const theos = verse.g.filter((w) => normal(w) === 'θεός').length;
  const gods = tokens.filter((t) => t.letters === 'god').length;
  const stems = verse.g.map((w, i) => {
    if (kinds[i] === 'article' || kinds[i] === 'name') return [];
    const own = glossStems(gloss(w.l));
    return normal(w) === 'κύριος' && theos >= gods ? own.filter((stem) => stem !== 'god') : own;
  });
  const place = (i: number, j: number): number => Math.abs((n > 1 ? i / (n - 1) : 0) - (m > 1 ? j / (m - 1) : 0));
  // a pair near the same place in both verses is a little heavier: of two 'and's the one in the same part of the verse is the one
  const weight = (i: number, j: number): number => {
    const c = confidence(verse.g[i], kinds[i], stems[i], tokens[j]);
    return c === 0 ? 0 : Math.max(1, Math.round((c - 0.1 * place(i, j)) * 1000));
  };
  const pairs: Pair[] = heaviestChain(n, m, weight).map(([g, t]) => ({ g, t, c: confidence(verse.g[g], kinds[g], stems[g], tokens[t]) }));

  // Brenton puts the English in its own order where the Greek's is not ('And God said' for καὶ εἶπεν ὁ θεός): what the chain left unpaired is paired out of order, the likeliest first, at a lower confidence
  const usedG = new Set(pairs.map((p) => p.g));
  const usedT = new Set(pairs.map((p) => p.t));
  const loose: Pair[] = [];
  const candidates: Array<Pair & { far: number }> = [];
  for (let g = 0; g < n; g++) {
    if (usedG.has(g) || kinds[g] === 'article') continue;
    for (let t = 0; t < m; t++) {
      if (usedT.has(t)) continue;
      const c = confidence(verse.g[g], kinds[g], stems[g], tokens[t]) - (kinds[g] === 'function' ? 0.2 : 0.05);
      if (c > 0.2) candidates.push({ g, t, c, far: place(g, t) });
    }
  }
  candidates.sort((a, b) => b.c - a.c || a.far - b.far || a.g - b.g || a.t - b.t);
  for (const { g, t, c } of candidates) {
    if (usedG.has(g) || usedT.has(t)) continue;
    usedG.add(g);
    usedT.add(t);
    loose.push({ g, t, c });
  }
  // an article goes with the 'the' just before the English of the noun it belongs to: the first paired word within three words after it
  const paired = new Map([...pairs, ...loose].map((p) => [p.g, p]));
  for (let g = 0; g < n; g++) {
    if (usedG.has(g) || kinds[g] !== 'article') continue;
    // the article of an infinitive that has no English (yet) has no 'the' of the noun after it: that one is the noun's article's (mw-u2w5klk.349.315)
    if (articularInfinitive(verse.g, g) && !paired.has(g + 1)) continue;
    for (let k = g + 1; k < Math.min(n, g + 4); k++) {
      const noun = paired.get(k);
      if (!noun) continue;
      const before = noun.t - 1;
      if (before >= 0 && !usedT.has(before) && tokens[before].letters === 'the') {
        usedG.add(g);
        usedT.add(before);
        loose.push({ g, t: before, c: 0.5 });
      }
      break;
    }
  }
  // the words between two chained pairs: one Greek content word and one English content word, or the same few of each, pair by their place
  const bounds: Array<[number, number]> = [[-1, -1], ...pairs.map((p): [number, number] => [p.g, p.t]), [n, m]];
  for (let k = 0; k + 1 < bounds.length; k++) {
    const greek: number[] = [];
    for (let i = bounds[k][0] + 1; i < bounds[k + 1][0]; i++) if (!usedG.has(i) && (kinds[i] === 'content' || kinds[i] === 'name')) greek.push(i);
    const english: number[] = [];
    for (let j = bounds[k][1] + 1; j < bounds[k + 1][1]; j++) if (!usedT.has(j) && tokens[j].letters !== '' && !FUNCTION_ENGLISH.has(tokens[j].letters)) english.push(j);
    // the words are in step only if each Greek word may be the English word's: a finite verb or an infinitive takes only an English word that may be a verb (mw-u2w5klk.349.264), or the whole gap is left
    if (greek.length > 0 && greek.length === english.length && greek.length < BY_PLACE.length && greek.every((g, x) => verbFits(verse.g[g].p, tokens, english[x]))) {
      greek.forEach((g, x) => {
        usedG.add(g);
        usedT.add(english[x]);
        loose.push({ g, t: english[x], c: BY_PLACE[greek.length] });
      });
    }
  }
  // an article the chain or a pass gave a 'the' goes with the noun after the infinitive, not with the infinitive, unless the English of the infinitive itself comes right after that 'the' ('in the keeping', Psa 18:12):
  // the 'the' is let go, and the article of the noun takes it if the English noun is the word right after it (Num 1:51: τῷ παρεμβάλλειν τὴν σκηνὴν, 'in pitching the tabernacle', mw-u2w5klk.349.315)
  const byG = new Map([...pairs, ...loose].map((p) => [p.g, p]));
  const dropped = new Set<Pair>();
  for (const p of [...pairs, ...loose]) {
    if (kinds[p.g] !== 'article' || !articularInfinitive(verse.g, p.g)) continue;
    if (byG.get(p.g + 1)?.t === p.t + 1) continue;
    dropped.add(p);
    usedG.delete(p.g);
    usedT.delete(p.t);
  }
  const kept = [...pairs, ...loose].filter((p) => !dropped.has(p));
  const regiven: Pair[] = [];
  for (const p of dropped) {
    for (let g = p.g + 1; g < n; g++) {
      if (usedG.has(g) || kinds[g] !== 'article') continue;
      const noun = kept.filter((q) => q.g > g && q.g < Math.min(n, g + 4)).sort((a, b) => a.g - b.g)[0];
      if (!noun || noun.t - 1 !== p.t) continue;
      usedG.add(g);
      usedT.add(p.t);
      regiven.push({ g, t: p.t, c: 0.5 });
      break;
    }
  }
  const all = [...kept, ...regiven].sort((a, b) => a.t - b.t);

  // chunks in English order: a chunk for each paired word, a remainder for each run of the others
  const chunks: EnglishChunk[] = [];
  const at = new Map<number, number>();
  const pairAt = new Map(all.map((p) => [p.t, p]));
  const flush = (run: number[]): void => {
    if (run.length === 0) return;
    const chunk: EnglishChunk = { t: run.map((j) => tokens[j].text).join(' '), g: [] };
    const supplied = run.flatMap((j, x) => (tokens[j].supplied ? [x] : []));
    if (supplied.length > 0) chunk.s = supplied;
    chunk.y = 'align?';
    chunks.push(chunk);
  };
  let run: number[] = [];
  tokens.forEach((token, j) => {
    const pair = pairAt.get(j);
    if (!pair) {
      run.push(j);
      return;
    }
    flush(run);
    run = [];
    const chunk: EnglishChunk = { t: token.text, g: [pair.g] };
    if (token.supplied) chunk.s = [0];
    chunk.c = round2(pair.c);
    chunk.y = 'align';
    at.set(pair.g, chunks.length);
    chunks.push(chunk);
  });
  flush(run);

  const g = verse.g.map((w, i) => {
    const word: GreekWord = { ...w };
    delete word.e;
    if (at.has(i)) word.e = at.get(i);
    return word;
  });
  const sure = all.filter((p) => round2(p.c) >= SURE).length;
  return { verse: { ...verse, g, e: chunks }, share: { tokens: m, pairedTokens: all.length, words, paired: all.length, sure } };
}

// ---------------------------------------------------------------- a chapter, and the report

/** The English words Brenton supplies in front of a Greek verb that has none of its own: 'Let there be' for Γενηθήτω, 'there was' and 'it was' for ἐγένετο, 'he called' for ἐκάλεσεν, 'I have' for δέδωκα, 'it shall' for ἔσται. */
export const SUPPLIED_FOR_VERB = new Set(['let', 'there', 'it', 'he', 'she', 'they', 'we', 'i', 'you', 'thou', 'ye', 'have', 'had', 'shall', 'will', 'us', 'them']);

/** 'us' and 'them' are often the object of the verb before them ('blessed them'), so they lead a verb only after 'let' ('Let us make', 'let them be'): a run of supplied words does not start with one. */
const OBJECT_WORDS = new Set(['us', 'them']);

/** Words that may stand between a supplied-for-verb run and its verb without ending the reach: 'I have not found', 'let us there make', 'we shall never see'. */
const BETWEEN_WORDS = new Set(['not', 'there', 'never', 'also']);

const MOODS = /^V-\w*([IMSO])-([123])[SP]$/;

/** Whether a Greek parsing is a finite verb; `jussive` narrows it to a verb a 'Let' can lead: the third-person imperative, the subjunctive in the first or third person ('Let us make'). */
function finiteVerb(parse: string, jussive: boolean): boolean {
  const m = MOODS.exec(parse);
  if (!m) return false;
  return !jussive || (m[1] === 'M' && m[2] === '3') || (m[1] === 'S' && m[2] !== '2');
}

/**
 * The last words of a chunk with no Greek, when they are such words and a chunk of a Greek verb follows, join that chunk ('Let there' + 'be' is 'Let there be'), so a tap on the leading half of the
 * phrase finds the verb; the words before them stay a chunk of their own ('And he' + 'called' is 'And' and 'he called'). The verb's chunk keeps its `g`, `c` and `y`; the supplied marks of both parts
 * are kept, at their place among the joined words. `e` of each Greek word follows its chunk.
 *
 * When the verb is not the next chunk (mw-u2w5klk.274.14, .15) the words cannot join it: 'Let us' + 'not' + 'kill' ('Let us not kill him', Genesis 37:21), 'I have' + 'not' + 'found', 'let us' + 'there' + 'make',
 * 'Let' + 'the water' + 'be collected'. They stay a chunk of their own and are paired to the verb's Greek word, with a confidence of 0.5, without joining: the verb's Greek word keeps pointing at the verb's own
 * chunk, and a tap on either English chunk opens the verb's sheet. After 'not', 'there', 'never' or 'also' any finite verb is the verb; after 'let' the verb is the first third-person imperative or subjunctive
 * ahead in the clause (not past a comma, a full stop or another finite verb), however many words of the subject lie between.
 */
function joinSupplied(verse: Verse): Verse {
  const isVerb = (chunk: EnglishChunk | undefined): chunk is EnglishChunk => chunk !== undefined && chunk.g.some((k) => verse.g[k]?.p.startsWith('V-'));
  const wordsOf = (chunk: EnglishChunk): string[] => chunk.t.split(/\s+/).filter(Boolean);
  /** how many of the chunk's last words are supplied-for-verb words */
  const tailOf = (chunk: EnglishChunk): number => {
    const words = wordsOf(chunk);
    let n = 0;
    // a word that ends a clause ('it;') leads no verb: the pronoun settlePronouns lets go of at the end of a clause stays a chunk of its own
    while (n < words.length && SUPPLIED_FOR_VERB.has(lettersOf(words[words.length - 1 - n])) && !/[.,;:!?]$/.test(words[words.length - 1 - n])) n++;
    // the run starts with the first word that is not an object word (the 'them' of 'blessed them' belongs to the verb before it)
    while (n > 0 && OBJECT_WORDS.has(lettersOf(words[words.length - n]))) n--;
    return chunk.g.length === 0 ? n : 0;
  };
  /** the Greek word a run of supplied words that does not stand directly before its verb belongs to, or undefined */
  const verbAhead = (i: number, tail: number): number | undefined => {
    const words = wordsOf(verse.e[i]);
    const leadsLet = lettersOf(words[words.length - tail]) === 'let';
    // nothing but 'not' and 'there' between: any finite verb is the verb ('Let us not kill', Greek future); further off, a 'Let' wants a verb of its own mood
    let near = true;
    for (let j = i + 1; j < verse.e.length && j <= i + 12; j++) {
      const chunk = verse.e[j];
      const finite = chunk.g.filter((k) => finiteVerb(verse.g[k]?.p ?? '', leadsLet && !near));
      if (finite.length > 0) return finite[0];
      const between = wordsOf(chunk).length === 1 && BETWEEN_WORDS.has(lettersOf(chunk.t));
      if (!between) near = false;
      if (leadsLet) {
        // a 'Let' reaches over its subject, but not out of its clause, past another finite verb or into another 'let'
        if (chunk.g.some((k) => finiteVerb(verse.g[k]?.p ?? '', false)) || /[,;.:?!]$/.test(chunk.t) || tailOf(chunk) > 0) return undefined;
      } else if (!between) return undefined;
    }
    return undefined;
  };
  const plan = verse.e.map((chunk, i): { tail: number; to?: number } | null => {
    const tail = tailOf(chunk);
    if (tail === 0) return null;
    if (isVerb(verse.e[i + 1])) return { tail };
    const to = verbAhead(i, tail);
    return to === undefined ? null : { tail, to };
  });
  if (plan.every((p) => p === null)) return verse;
  const e: EnglishChunk[] = [];
  for (let i = 0; i < verse.e.length; i++) {
    const chunk = verse.e[i];
    const next = verse.e[i + 1];
    const how = plan[i];
    if (how === null) {
      e.push(chunk);
      continue;
    }
    const words = wordsOf(chunk);
    const cut = words.length - how.tail;
    if (cut > 0) {
      const head: EnglishChunk = { ...chunk, t: words.slice(0, cut).join(' ') };
      const headS = (chunk.s ?? []).filter((k) => k < cut);
      if (headS.length > 0) head.s = headS;
      else delete head.s;
      e.push(head);
    }
    const ownS = (chunk.s ?? []).filter((k) => k >= cut).map((k) => k - cut);
    if (how.to !== undefined) {
      // paired without joining: the verb is not the next chunk
      const lead: EnglishChunk = { t: words.slice(cut).join(' '), g: [how.to], c: 0.5, y: 'align' };
      if (ownS.length > 0) lead.s = ownS;
      e.push(lead);
      continue;
    }
    const s = [...ownS, ...(next.s ?? []).map((k) => k + how.tail)];
    const joined: EnglishChunk = { t: `${words.slice(cut).join(' ')} ${next.t}`, g: [...next.g] };
    if (s.length > 0) joined.s = s;
    if (next.c !== undefined) joined.c = next.c;
    if (next.y !== undefined) joined.y = next.y;
    e.push(joined);
    i++;
  }
  const g = verse.g.map((w) => {
    const word: GreekWord = { ...w };
    delete word.e;
    return word;
  });
  // a Greek word points at the last chunk that holds it: the verb's own, which follows the English words paired to it
  e.forEach((chunk, i) => chunk.g.forEach((k) => (g[k].e = i)));
  return { ...verse, g, e };
}

// ---------------------------------------------------------------- the Lord and the master

const normal = (word: GreekWord | undefined): string => (word?.l ?? '').normalize('NFC');

/** The English words Brenton renders κύριος by (lettersOf takes off a possessive: "my master's" is 'master'). */
const LORD_ENGLISH = new Set(['lord', 'master']);

/** The first letter of an English word is a capital: 'Lord' is the LORD, 'master' and 'lord' a man's. */
const capitalEnglish = (raw: string): boolean => /^[^\p{L}]*\p{Lu}/u.test(raw);

/** The first letter of a Greek word is a capital (Swete prints Κύριος for the LORD most of the time, κύριος where he reads it as a man's, and sometimes for the LORD too). */
const capitalGreek = (word: GreekWord): boolean => /^[^\p{L}]*\p{Lu}/u.test(word.t);

/** The words of a chunk's text that are the English for κύριος, and whether every other word is a little word ('the Lord', 'my master', 'then shall the Lord'). */
function lordOf(chunk: EnglishChunk): { raw: string } | undefined {
  const words = chunk.t.split(/\s+/).filter(Boolean);
  const lords = words.filter((w) => LORD_ENGLISH.has(lettersOf(w)));
  if (lords.length !== 1) return undefined;
  const others = words.filter((w) => !LORD_ENGLISH.has(lettersOf(w)));
  return others.every((w) => FUNCTION_ENGLISH.has(lettersOf(w))) ? { raw: lords[0] } : undefined;
}

/** A chunk that is only 'God' (and little words): the English for θεός, however the aligner came to pair it. */
const godChunk = (chunk: EnglishChunk): boolean => {
  const words = chunk.t.split(/\s+/).filter(Boolean).map(lettersOf);
  return words.includes('god') && words.every((w) => w === 'god' || FUNCTION_ENGLISH.has(w));
};

/**
 * The Greek κύριος words of a verse go to the English that renders each (mw-u2w5klk.349.27). The aligner pairs one Greek word with one English word in the order of both verses, and Brenton does not keep
 * the Greek order where Κύριος δὲ εὐλόγησεν τὸν κύριόν μου is 'And the Lord has blessed my master' (the Lord comes before the 'And', and 'my' before its noun), so the chain takes the order-keeping pairs (And, the,
 * and 'Lord' with the κύριος word nearest) and the other word, 'master', stays in a remainder, where the model pass has to find no Greek for it. And the lexicon's gloss of κύριος is 'lord, God', so 'God'
 * is paired to a κύριος word as readily as to θεός ('the Lord the God of my master': 'God' to κυρίου, θεὸς with no English, 'master' with no Greek).
 * The model's rows are held to the runs of the aligner, so this runs after them, as joinSupplied does, and never feeds lxx:align-choose (alignRuns). It acts on a verse with an English 'lord' or 'master' that
 * has no Greek word and a κύριος word to give it, and on nothing else:
 *   - a chunk of 'God' that holds a κύριος word moves to a θεός word that has no English, when the verse has more English for κύριος than κύριος words free;
 *   - then each chunk of 'Lord', 'lord' or 'master' (alone, or with little words) that has no Greek word or holds one κύριος word takes a κύριος word: a lower-case English word the lower-case Greek one (κύριον, κυρίου),
 *     a capital the capital one (Κύριος, Κύριε), each in the order of the verse; what is left takes what is left, in order. The verse that has more English than Greek for it is left as it was.
 *   - a verse with no κύριος word free for an English 'Lord' (Genesis 4:13 and 30:30, 'the Lord God' for one κύριος word) lets it take the word a neighbouring 'God' holds, and the 'God' keeps it (mw-u2w5klk.349.95).
 * A chunk keeps its `c` and `y`; a Greek word with no English any more has no `e`.
 */
export function settleLords(verse: Verse): Verse {
  const heldBy = new Map<number, number>();
  verse.e.forEach((chunk, i) => chunk.g.forEach((k) => heldBy.set(k, i)));
  const lords = verse.g.flatMap((w, k) => (normal(w) === 'κύριος' ? [k] : []));
  if (lords.length === 0) return verse;
  type Item = { chunk: number; capital: boolean };
  const items: Item[] = [];
  const gods: number[] = [];
  verse.e.forEach((chunk, i) => {
    if (chunk.y !== 'align' && chunk.y !== 'model') return;
    const lord = lordOf(chunk);
    if (lord && (chunk.g.length === 0 || (chunk.g.length === 1 && normal(verse.g[chunk.g[0]]) === 'κύριος'))) items.push({ chunk: i, capital: capitalEnglish(lord.raw) });
    else if (chunk.g.length === 1 && normal(verse.g[chunk.g[0]]) === 'κύριος' && godChunk(chunk)) gods.push(i);
  });
  // only a verse with an English 'lord' or 'master' that has no Greek word is touched: a verse whose κύριος words all have their English is as the aligner and the model left it
  if (!items.some((it) => verse.e[it.chunk].g.length === 0)) return verse;

  const isItem = new Set(items.map((it) => it.chunk));
  const free = (k: number): boolean => !heldBy.has(k) || isItem.has(heldBy.get(k)!);
  const moves = new Map<number, number>(); // a God chunk -> the θεός word it takes
  let slots = lords.filter(free);
  const freeTheos = verse.g.flatMap((w, k) => (normal(w) === 'θεός' && !heldBy.has(k) ? [k] : []));
  for (const god of gods) {
    if (items.length <= slots.length || freeTheos.length === 0) break;
    const k = verse.e[god].g[0];
    moves.set(god, freeTheos.shift()!);
    slots = [...slots, k].sort((a, b) => a - b);
  }
  // a verse with no κύριος word free for each English 'Lord' (Genesis 4:13 and 30:30, 'the Lord God' for τὸν κύριον: one Greek word, two English words, mw-u2w5klk.349.95): the 'Lord' shares the word a 'God' chunk holds, and the 'God' keeps it
  const borrow = items.length > slots.length ? gods.filter((god) => !moves.has(god)).map((god) => verse.e[god].g[0]).sort((a, b) => a - b) : [];
  if (items.length > slots.length + borrow.length) return verse;

  const given = new Map<number, number>(); // an item's chunk -> its κύριος word
  const left = [...slots];
  const take = (item: Item, same: (k: number) => boolean, from: number[] = left): void => {
    const at = from.findIndex(same);
    if (at < 0) return;
    given.set(item.chunk, from[at]);
    from.splice(at, 1);
  };
  for (const item of items) take(item, (k) => capitalGreek(verse.g[k]) === item.capital);
  for (const item of items) if (!given.has(item.chunk)) take(item, () => true);
  for (const item of items) if (!given.has(item.chunk)) take(item, (k) => capitalGreek(verse.g[k]) === item.capital, borrow);
  for (const item of items) if (!given.has(item.chunk)) take(item, () => true, borrow);

  const e = verse.e.map((chunk, i): EnglishChunk => {
    if (given.has(i)) return { ...chunk, g: [given.get(i)!] };
    if (moves.has(i)) return { ...chunk, g: [moves.get(i)!] };
    return chunk;
  });
  const changed = e.some((chunk, i) => chunk !== verse.e[i] && (chunk.g[0] !== verse.e[i].g[0] || chunk.g.length !== verse.e[i].g.length));
  if (!changed) return verse;
  const g = verse.g.map((w) => {
    const word: GreekWord = { ...w };
    delete word.e;
    return word;
  });
  // a Greek word points at the last chunk that holds it
  e.forEach((chunk, i) => chunk.g.forEach((k) => (g[k].e = i)));
  return { ...verse, g, e };
}

/** A Greek word the pronoun table judges: a personal pronoun (P-GSM, P-1GS, P-2NP) or a possessive adjective (S-1SGSN). */
const isPersonal = (word: GreekWord): boolean => /^(P-([12][NGDA][SP]|[NGDA][SP][MFN])|S-[123][SP][NGDA][SP][MFN])$/.test(word.p);

/** The parse of the Greek word before the one at `k` when the chunk is one the model pass cut (pronounFits `before`), else undefined: the aligner's own pairs are by place and get no such leave. */
const contextOf = (verse: Verse, chunk: EnglishChunk, k: number): string | undefined => (chunk.y === 'model' ? verse.g[k - 1]?.p : undefined);

/** The English pronoun of a chunk that is one word of the table ('his', 'him.'), or undefined. */
const pronounOf = (chunk: EnglishChunk): string | undefined => {
  const words = chunk.t.split(/\s+/).filter(Boolean);
  const absolute = words.length === 1 ? ABSOLUTE_POSSESSIVE.exec(words[0]) : null;
  const letters = absolute ? `${absolute[1].toLowerCase()}s` : words.length === 1 ? lettersOf(words[0]) : '';
  return PRONOUN_TABLE[letters] ? letters : undefined;
};

/**
 * The English pronouns of a verse take the Greek pronouns they agree with (mw-u2w5klk.349.207, pronounFits). The aligner pairs by place and its gloss of αὐτός is 'he, him, his, she, her, it, its, they, them,
 * their', so a 'he' holds the genitive αὐτοῦ that belongs to the 'his' after it. Changing the pairing there would renumber the runs the model's rows are held to, so this runs after the rows, as settleLords does,
 * and never feeds lxx:align-choose (alignRuns). A chunk the aligner paired (y 'align') or the model pass cut (y 'model', mw-u2w5klk.349.210: 'it,' on αὐτοῦ, Lev 6:9; 'your' on ἡμῶν, Deu 1:6) that is one English pronoun and holds one Greek pronoun it does not fit lets the Greek word go; then each Greek pronoun with no English
 * (the ones let go, and any the aligner left) takes the nearest English pronoun it fits that has no Greek: one a violation let go, or one the model settled as having no Greek ('them.' with αὐτοῖς let go from 'he');
 * a remainder of the aligner (y 'align?') is the model pass's to settle and is given nothing, so the runs a session reads keep their numbers. An English pronoun left with no Greek keeps its chunk with no Greek. A chunk keeps its `y`; one given a Greek word has `c` 0.4 (a guess by place).
 */
export function settlePronouns(verse: Verse): Verse {
  const letters = (chunk: EnglishChunk): string => pronounOf(chunk) ?? '';
  const violators = new Set<number>();
  verse.e.forEach((chunk, i) => {
    if ((chunk.y !== 'align' && chunk.y !== 'model') || chunk.g.length !== 1 || !pronounOf(chunk)) return;
    const word = verse.g[chunk.g[0]];
    if (word && isPersonal(word) && !pronounFits(word.p, letters(chunk), contextOf(verse, chunk, chunk.g[0]))) violators.add(i);
  });
  if (violators.size === 0) return verse;
  const held = new Set(verse.e.flatMap((chunk, i) => (violators.has(i) ? [] : chunk.g)));
  const free: number[] = [];
  verse.g.forEach((word, k) => {
    if (isPersonal(word) && !held.has(k)) free.push(k);
  });
  const targets: number[] = [];
  verse.e.forEach((chunk, i) => {
    if (!pronounOf(chunk)) return;
    if (violators.has(i) || (chunk.g.length === 0 && (chunk.y === 'align' || chunk.y === 'model'))) targets.push(i);
  });
  const placeOf = (index: number, count: number): number => (count > 1 ? index / (count - 1) : 0);
  const candidates = targets.flatMap((t) =>
    free.filter((k) => pronounFits(verse.g[k].p, letters(verse.e[t]), contextOf(verse, verse.e[t], k))).map((k) => ({ t, k, far: Math.abs(placeOf(t, verse.e.length) - placeOf(k, verse.g.length)) })),
  );
  candidates.sort((a, b) => a.far - b.far || a.k - b.k || a.t - b.t);
  const given = new Map<number, number>();
  const taken = new Set<number>();
  for (const { t, k } of candidates) {
    if (given.has(t) || taken.has(k)) continue;
    given.set(t, k);
    taken.add(k);
  }
  const e = verse.e.map((chunk, i): EnglishChunk => {
    if (given.has(i)) return { ...chunk, g: [given.get(i)!], c: 0.4 };
    if (violators.has(i)) {
      const released: EnglishChunk = { ...chunk, g: [] };
      // a chunk the model cut keeps the confidence it was given: it still says the model read this English as it is
      if (chunk.y !== 'model') delete released.c;
      return released;
    }
    return chunk;
  });
  const g = verse.g.map((w) => {
    const word: GreekWord = { ...w };
    delete word.e;
    return word;
  });
  // a Greek word points at the last chunk that holds it
  e.forEach((chunk, i) => chunk.g.forEach((k) => (g[k].e = i)));
  return { ...verse, g, e };
}

/** What the report says of one chapter. */
export interface AlignShare {
  /** Swete's code, lower case */
  code: string;
  book: string;
  chapter: number;
  verses: number;
  words: number;
  paired: number;
  sure: number;
  tokens: number;
  pairedTokens: number;
  /** the Greek words whose chunk the model pass cut (y 'model') */
  model: number;
}

/** Where a build puts the share of each chapter it aligned; passing one to buildLxx is what asks it to align. */
export interface AlignSink {
  shares: AlignShare[];
  /** the model pass's rows by `<book>/<chapter>` (align-choose.ts readModelDir); absent: no model pass */
  model?: ReadonlyMap<string, readonly ModelRow[]>;
  /** keep each chapter as alignRuns leaves it (no rows, no joinSupplied): the chapter `lxx:align-choose` lists and checks against, so its run numbers are the ones the ship applies the rows at */
  runsOnly?: boolean;
}

/**
 * The chapter at the stage the model pass's rows are applied at: each verse through alignVerse, nothing else (no rows, no joinSupplied). A row names a run by its number, so a listing and a check of
 * the runs (align-choose.ts) and alignChapter must number them at this one stage: joinSupplied, which runs after the rows, makes 'She will' + 'love' one chunk and takes a run away (mw-u2w5klk.349.16).
 */
export function alignRuns(chapter: Chapter, gloss: (lemma: string) => string): { chapter: Chapter; share: AlignShare } {
  const share: AlignShare = { code: chapter.code, book: chapter.book, chapter: chapter.chapter, verses: chapter.verses.length, words: 0, paired: 0, sure: 0, tokens: 0, pairedTokens: 0, model: 0 };
  const verses = chapter.verses.map((verse) => {
    const out = alignVerse(verse, gloss);
    share.words += out.share.words;
    share.paired += out.share.paired;
    share.sure += out.share.sure;
    share.tokens += out.share.tokens;
    share.pairedTokens += out.share.pairedTokens;
    return out.verse;
  });
  return { chapter: { ...chapter, verses }, share };
}

export function alignChapter(chapter: Chapter, gloss: (lemma: string) => string, rows: readonly ModelRow[] = []): { chapter: Chapter; share: AlignShare; stale: string[] } {
  // an `ok` row only records that a suspect pair was read (align-suspect.ts): it is no choice, and a chapter with only those is no chapter the model has been through
  const model = rows.filter((r) => r.run !== OK_RUN);
  const { chapter: runs, share } = alignRuns(chapter, gloss);
  const modelled = applyModel(runs, model);
  // the fixes of the aligner's own pairs (applyFixes) come after the runs, so a run's number is the aligner's own, and before joinSupplied
  const fixed = applyFixes(modelled.chapter, model);
  modelled.chapter = fixed.chapter;
  modelled.stale.push(...fixed.stale);
  // a chapter the model pass has been through: the Lord and the master each take the κύριος word that renders them (after the rows, which are held to the aligner's own runs)
  if (model.length > 0) modelled.chapter = { ...modelled.chapter, verses: modelled.chapter.verses.map(settleLords) };
  // the English pronouns take the Greek pronouns they agree with in case and number (pronounFits); a pronoun let go of with no Greek of its own is one of the words that join the verb after it
  const counts = (v: Verse): { paired: number; sure: number } => ({
    paired: v.g.filter((w) => w.e !== undefined).length,
    sure: v.g.filter((w) => w.e !== undefined && round2(v.e[w.e].c ?? 0) >= SURE).length,
  });
  modelled.chapter = {
    ...modelled.chapter,
    verses: modelled.chapter.verses.map((verse) => {
      const out = settlePronouns(verse);
      if (out !== verse) {
        // the share a chapter with no model pass is given is the aligner's own: what this stage let go or gave is counted in it
        const [was, now] = [counts(verse), counts(out)];
        share.paired += now.paired - was.paired;
        share.pairedTokens += now.paired - was.paired;
        share.sure += now.sure - was.sure;
      }
      return out;
    }),
  };
  // after the model pass, so the runs it numbers are the aligner's own: the words Brenton supplies for a verb join its chunk
  modelled.chapter = { ...modelled.chapter, verses: modelled.chapter.verses.map(joinSupplied) };
  if (model.length > 0) {
    // the share of a chapter the model cut is read from the chapter itself
    share.paired = 0;
    share.sure = 0;
    share.pairedTokens = 0;
    for (const verse of modelled.chapter.verses) {
      verse.e.forEach((chunk, i) => {
        // a Greek word is counted once, at the chunk it points at (joinSupplied pairs the words that lead a verb to it as well)
        const own = chunk.g.filter((k) => verse.g[k]?.e === i);
        if (chunk.g.length === 0 || chunk.y === 'whole') return;
        share.paired += own.length;
        if (round2(chunk.c ?? 0) >= SURE) share.sure += own.length;
        if (chunk.y === 'model') share.model += own.length;
        share.pairedTokens += chunk.t.split(/\s+/).filter(Boolean).length;
      });
    }
  }
  return { chapter: modelled.chapter, share, stale: modelled.stale };
}

// Which chapters ship (the chapter bar) depends on which books have a Morpheus cache, and the cache is git-ignored: a worktree borrows the Laptop's (lxx:link), a host may have none. The report
// therefore says which books it was derived without a cache, and a run on a host whose answer is another leaves the report alone (mw-u2w5klk.349.24; morpheus.ts refuseOtherCaches).

const pct = (part: number, whole: number): string => (whole === 0 ? '—' : `${((100 * part) / whole).toFixed(1)}%`);
const num = (n: number): string => n.toLocaleString('en-US');

const ALIGN_HEADER = ['| Chapter | Verses | Greek words | Aligned | Aligned share | At confidence 0.6 or more | By the model pass |', '| --- | --- | --- | --- | --- | --- | --- |'];
const alignLine = (name: string, s: { verses: number; words: number; paired: number; sure: number; model: number }): string =>
  `| ${name} | ${num(s.verses)} | ${num(s.words)} | ${num(s.paired)} | ${pct(s.paired, s.words)} | ${pct(s.sure, s.words)} | ${s.model === 0 ? '—' : `${num(s.model)} (${pct(s.model, s.words)})`} |`;

/** The report's text for any shares: one row for each chapter shipped, one for each book and the sum (a book's own file is renderBookReport). */
export function renderAlignReport(shares: readonly AlignShare[], withoutMorpheus?: readonly string[]): string {
  const rows = [...shares].sort((a, b) => (a.code < b.code ? -1 : a.code > b.code ? 1 : a.chapter - b.chapter));
  const header = ALIGN_HEADER;
  const line = alignLine;
  const out = [...(withoutMorpheus ? [morpheusLine(withoutMorpheus), ''] : []), '### Each chapter shipped', '', ...header, ...rows.map((s) => line(`${s.book} ${s.chapter}`, s))];
  const books = new Map<string, AlignShare[]>();
  for (const s of rows) books.set(s.code, [...(books.get(s.code) ?? []), s]);
  out.push('', '### Each book', '', ...header.map((h, i) => (i === 0 ? h.replace('Chapter', 'Book') : h)));
  for (const list of books.values()) {
    const sum = list.reduce((a, s) => ({ verses: a.verses + s.verses, words: a.words + s.words, paired: a.paired + s.paired, sure: a.sure + s.sure, model: a.model + s.model }), { verses: 0, words: 0, paired: 0, sure: 0, model: 0 });
    out.push(line(list[0].book, sum));
  }
  const total = rows.reduce((a, s) => ({ verses: a.verses + s.verses, words: a.words + s.words, paired: a.paired + s.paired, sure: a.sure + s.sure, tokens: a.tokens + s.tokens, pairedTokens: a.pairedTokens + s.pairedTokens, model: a.model + s.model }), { verses: 0, words: 0, paired: 0, sure: 0, tokens: 0, pairedTokens: 0, model: 0 });
  out.push('', `${rows.length} chapter${rows.length === 1 ? '' : 's'}: ${num(total.paired)} of ${num(total.words)} Greek words aligned (${pct(total.paired, total.words)}), ${num(total.model)} of them by the model pass (y \`model\`); ${num(total.pairedTokens)} of ${num(total.tokens)} English words are in a chunk of Greek (${pct(total.pairedTokens, total.tokens)}), the rest are in remainder chunks (y \`align?\`, waiting for the model pass) or in English the model found no Greek for.`);
  return out.join('\n');
}

/**
 * The one book's file as it is written: its chapters' shares, the line that says whether the book was derived without a Morpheus cache, the line that says by which mapping its cache was made
 * (`mapping`; the current one unless the book had no cache, mw-u2w5klk.437), and the book's own row. Nothing in it reads another book.
 */
export function renderBookReport(shares: readonly AlignShare[], without: boolean, mapping: number | undefined = without ? undefined : MAPPING_VERSION): string {
  const rows = [...shares].sort((a, b) => a.chapter - b.chapter);
  const { code, book } = rows[0];
  const sum = rows.reduce((a, s) => ({ verses: a.verses + s.verses, words: a.words + s.words, paired: a.paired + s.paired, sure: a.sure + s.sure, model: a.model + s.model }), { verses: 0, words: 0, paired: 0, sure: 0, model: 0 });
  return [
    `${book}: the aligned share of each chapter shipped`,
    '',
    `GENERATED by \`npm run lxx:align-expect -- --book ${code}\` (and by \`npm run lxx:align\`, for every book): do not edit it. The columns are those of docs/lxx-align.md, 'The report'.`,
    '',
    morpheusLine(without ? [code] : []),
    mappingLine(without ? undefined : mapping),
    '',
    ...ALIGN_HEADER,
    ...rows.map((s) => alignLine(`${s.book} ${s.chapter}`, s)),
    '',
    ...ALIGN_HEADER.map((h, i) => (i === 0 ? h.replace('Chapter', 'Book') : h)),
    alignLine(book, sum),
    '',
  ].join('\n');
}

/** The chapters a book's file has a row for: the rows whose first cell ends in a number (the book's own row ends in its name). */
const reportedChapters = (text: string): number[] => [...text.matchAll(/^\| [^|\n]* (\d+) \|/gm)].map((m) => Number(m[1]));

/**
 * Throws, naming the chapters and `--force`, when the book's file has a row for a chapter that is not among `shares`: it shipped when the file was written and does not on this host, so a new file would
 * lose its row and give a smaller total with no word of it (mw-u2w5klk.349.437). Does nothing with `force` or with no file. `why` are the ship's lines that say what holds them here.
 */
export function refuseDroppedChapters(file: string, shares: readonly AlignShare[], force: boolean, why: (chapters: readonly number[]) => readonly string[] = () => []): void {
  if (force || !existsSync(file)) return;
  const shipped = new Set(shares.map((s) => s.chapter));
  const dropped = reportedChapters(readFileSync(file, 'utf8')).filter((n) => !shipped.has(n));
  if (dropped.length === 0) return;
  throw new Error(
    [
      `${file} has a row for chapter${dropped.length === 1 ? '' : 's'} ${dropped.join(', ')}, which did not ship on this host, so it is left as it was.`,
      ...why(dropped),
      'Give this host what the chapter is missing (the Laptop\'s Morpheus caches: `npm run lxx:link`) and run again; `--force` writes the file without the row.',
    ].join('\n'),
  );
}

/**
 * Writes the book's file (docs/lxx-align/<code>.txt), where `shares` are its chapters; false where the file already says it. A file written on a host whose Morpheus cache for the book was another is
 * left as it was and the run fails, naming both (mw-u2w5klk.349.24), as it is where a chapter it has a row for is not among `shares` (refuseDroppedChapters); `force` writes it anyway. As lxx:report does (mw-u2w5klk.401), a host with MORE caches than the file records writes over it
 * (mw-u2w5klk.403): only a run without a cache the file records having would drop Morpheus-derived lines, and that one is refused.
 */
export function writeBookReport(file: string, shares: readonly AlignShare[], without: boolean, force = false, mapping: number | undefined = without ? undefined : MAPPING_VERSION): boolean {
  if (shares.length === 0) throw new Error(`no chapter of the book was shipped, so ${file} is left as it was`);
  const now = existsSync(file) ? readFileSync(file, 'utf8') : undefined;
  if (now !== undefined) {
    refuseOtherCaches(file, now, without ? [shares[0].code] : [], force, true);
    refuseOlderMapping(file, now, without ? undefined : mapping, force);
    refuseDroppedChapters(file, shares, force);
  }
  const next = renderBookReport(shares, without, mapping);
  if (next === now) return false;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, next);
  return true;
}

/** Writes the file of each book that has chapters among `shares`; the codes of the books whose file changed. */
export function writeBookReports(dir: string, shares: readonly AlignShare[], withoutMorpheus: readonly string[], force = false, mappings: Readonly<Record<string, number>> = {}): string[] {
  const books = new Map<string, AlignShare[]>();
  for (const s of shares) books.set(s.code, [...(books.get(s.code) ?? []), s]);
  // every book is asked before any is written, so a refusal writes nothing
  for (const [code, list] of books) refuseDroppedChapters(alignReportFile(code, dir), list, force);
  const changed: string[] = [];
  for (const [code, list] of books) if (writeBookReport(alignReportFile(code, dir), list, withoutMorpheus.includes(code), force, mappings[code])) changed.push(code);
  return changed;
}

// ---------------------------------------------------------------- the command

const USAGE = 'usage: npm run lxx:align [-- --out <dir>] [--no-morpheus] [--build <n>] [--force]';

export interface AlignOptions extends ShipOptions {
  /** the directory of the books' files to write; default docs/lxx-align */
  reportDir?: string;
}

/** Ships into `--out` (a temporary directory by default, removed after) and writes the aligned share of each chapter shipped. */
export async function runAlign(argv: readonly string[], options: AlignOptions = {}): Promise<AlignShare[]> {
  const { reportDir = ALIGN_REPORT_DIR, log = () => undefined, scratch = tmpdir(), ...ship } = options;
  const rest: string[] = [];
  let out: string | undefined;
  let force = false;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--force') force = true;
    else if (argv[i] === '--out') {
      out = argv[++i];
      if (!out || out.startsWith('--')) throw new Error(USAGE);
    } else rest.push(argv[i]);
  }
  const dir = out ?? mkdtempSync(join(scratch, 'lampas-lxx-align-'));
  try {
    // ship.ts reaches this file through the build, so it is loaded when it is needed
    const { runShip } = await import('./ship');
    const shipped = await runShip(['--out', dir, ...rest], { ...ship, scratch, log });
    const changed = writeBookReports(reportDir, shipped.aligned, shipped.withoutMorpheus, force, shipped.mappings);
    log(`lxx:align: ${shipped.aligned.length} chapter${shipped.aligned.length === 1 ? '' : 's'} aligned; ${reportDir}: ${changed.length === 0 ? 'every book is as it was' : `written for ${changed.join(', ')}`}`);
    return shipped.aligned;
  } finally {
    if (!out) rmSync(dir, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  requireSources('lxx:align', process.argv.slice(2));
  runAlign(process.argv.slice(2), { log: console.log }).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
