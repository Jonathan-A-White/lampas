// src/sermons/forTutor.ts — the sermons as the Bible talk's request tells the tutor of them (mw-qtu3zvz.6, `sermons`, docs/sermons.md 'The tutor'): the sermons of the passage the talk holds, as sermonsFor and sameThemeFor
// answer them for the verse (or the chapter), each {id, source, title, preacher, ref, theme?, plays?}, at most MAX_TUTOR_SERMONS (the passage's own rows first, then the rows on the same theme, which name the topic they came in by), and the verse's
// themes {topic, label}, at most MAX_TUTOR_THEMES. The tutor may link a row (`sermon`: '<source>:<id>') or narrow ('only Spurgeon', 'on grace') by answering with the rows that fit. The rows the chip opens are these same
// rows (tutorSermonRows), so a link names only what the request listed.
import { BOOKS, bookOf, referenceName, titleOf } from '../data/books';
import { addressOffered } from '../data/owned';
import { ownedResources } from '../data/repositories';
import { search, sermonsServiceKnown } from '../services/sermons';
import { enabledServiceSources, enabledSources, latestFor, loadKnownSermonSources, sameThemeFor, sermonsFor, sermonsOnTheme } from './index';
import { themesFor, type Theme } from '../themes';
import { themeKey } from '../themes/themesFor';
import { linkRowOfHit, type LinkRow } from './merge';
import { MLJ_ID, MLJ_PREACHER, MLJ_SOURCE, MLJ_TITLE, mljRow } from './mljLink';
import { videoOfRow } from './player';
import type { SermonPlace, SermonRef, SermonRow } from './types';

/** The most sermon rows a request lists (mw-fnvjof.17.286: twelve, from eight, so a chapter with several sources On lists a row of each; the fit gives rows up to eight before it gives the sermons up, trimSermons). */
export const MAX_TUTOR_SERMONS = 12;

/** The most themes (topics of the verse) a request lists. */
export const MAX_TUTOR_THEMES = 6;

/** One sermon as the tutor is told of it: `id` and `source` make the `sermon` link ('<source>:<id>'), `ref` is the preaching text as it is written ('Romans 5:8'), `theme` the topic a row came in by (a row on the same theme). */
export interface TutorSermon {
  id: string;
  source: string;
  title: string;
  preacher?: string;
  ref: string;
  theme?: string;
  /** true on a row the app plays in its own player (a video), the only rows the tutor's play-sermon takes (mw-qtu3zvz.84); left out on any other */
  plays?: true;
}

/** A topic of the verse, as the Themes line has it: `topic` is its id within its list, `label` the name the tutor says it by. */
export interface TutorTheme {
  topic: string;
  label: string;
}

/** The request's `sermons`: the rows and the verse's themes. */
export interface TutorSermons {
  rows: TutorSermon[];
  themes: TutorTheme[];
}

/** A row of the sermons sheet, with the topic it came in by where it is a row on the same theme. */
export type ListedSermon = SermonRow & { theme?: string };

/** The preaching text as it is written: 'Romans 5:8', 'Romans 5:6-11', 'Romans 5:12-6:4'. */
export function refText(ref: SermonRef): string {
  const name = `${referenceName(bookOf(ref.book)?.name ?? ref.book)} ${ref.chapter}`;
  if (ref.toChapter !== undefined && ref.toChapter !== ref.chapter) return `${name}:${ref.from}-${ref.toChapter}:${ref.to}`;
  return ref.to === ref.from ? `${name}:${ref.from}` : `${name}:${ref.from}-${ref.to}`;
}

/**
 * The rows the request lists, a sermon once, at most MAX_TUTOR_SERMONS, in the order given (the passage's own, then those on the same theme). When there are more than fit, the passage's own rows
 * are taken a source at a time (mw-fnvjof.17.286): the first row of each source, then the rest in order, then the rows that came in by a theme. A source that comes late in the list (Life Bible
 * Ministry's, after Spurgeon's six rows of Isaiah 1) still has a row to be linked or played, which 'play Pastor Paul's sermon' needs.
 */
export function listedSermons(rows: readonly ListedSermon[]): ListedSermon[] {
  const seen = new Set<string>();
  const once = rows.filter((row) => {
    const key = `${row.source}:${row.id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (once.length <= MAX_TUTOR_SERMONS) return once;
  const sources = new Set<string>();
  const firsts = once.filter((row) => !row.theme && !sources.has(row.source) && !!sources.add(row.source));
  const own = once.filter((row) => !row.theme && !firsts.includes(row));
  const byTheme = once.filter((row) => row.theme);
  const taken = new Set([...firsts, ...own, ...byTheme].slice(0, MAX_TUTOR_SERMONS));
  return once.filter((row) => taken.has(row));
}

/** The sermons to tell the tutor of, from the passage's rows and the rows on the same theme (`rows`, in that order) and the verse's `themes`. Undefined fields are left out. */
export function sermonsForTutor(rows: readonly ListedSermon[], themes: readonly Theme[]): TutorSermons {
  const told = listedSermons(rows).map(
    (row): TutorSermon => ({
      id: row.id,
      source: row.source,
      title: row.title,
      ...(row.preacher ? { preacher: row.preacher } : {}),
      ref: refText(row.ref),
      ...(row.theme ? { theme: row.theme } : {}),
      ...(videoOfRow(row) ? { plays: true as const } : {}),
    }),
  );
  const seen = new Set<string>();
  const topics: TutorTheme[] = [];
  for (const theme of themes) {
    // a theme two lists name, however written, is told once (mw-qtu3zvz.90, themeKey)
    const name = themeKey(theme.label);
    if (seen.has(name)) continue;
    seen.add(name);
    const key = `${theme.source}:${theme.topic}`;
    topics.push({ topic: key, label: theme.label });
    if (topics.length === MAX_TUTOR_THEMES) break;
  }
  return { rows: told, themes: topics };
}

/** What the talk holds of sermons: the rows a chip may open and what the request tells. */
export interface TalkSermons {
  rows: ListedSermon[];
  told: TutorSermons;
}

/**
 * The sermons of the place a talk holds (a verse, else the chapter): the sheet's own rows (the bundled ones with the service's newest, as the door counts them), then those on the same theme, and the verse's themes. A whole chapter has no themes and no rows on a theme. A source or a theme file that fails
 * is logged by the module and answers nothing; this never throws. Undefined only where the module throws; the Martyn Lloyd-Jones row (mljLink.ts) is always listed last.
 */
export async function talkSermonsFor(place: SermonPlace): Promise<TalkSermons | undefined> {
  try {
    const bundled = await sermonsFor(place);
    // the service's rows the bundle lacks (mw-qtu3zvz.63, the same chapter ask the door and the sheet share); offline or failing, the bundled rows stand
    const latest = await latestFor(place, bundled).catch(() => undefined);
    const found = latest?.found ?? bundled;
    // the verse's themes the tutor is told of are those with a sermon in a source that is On, as the Themes line has them (mw-qtu3zvz.81)
    const named = place.from === undefined ? [] : await themesFor(place).catch(() => []);
    const themes = (await Promise.all(named.map(async (theme) => ((await sermonsOnTheme(theme, latest !== undefined).catch(() => [])).length > 0 ? [theme] : [])))).flat();
    const same = await sameThemeFor(place, found).catch(() => ({ groups: [], more: 0 }));
    const rows: ListedSermon[] = [...found.here, ...found.chapter, ...same.groups.flatMap((group) => group.rows.map((row): ListedSermon => ({ ...row, theme: group.topic.label })))];
    // the Martyn Lloyd-Jones row (mw-qtu3zvz.280.17) is always the last, within the same cap: the tutor links the Trust's own search for the chapter when he is asked for one of his sermons
    const listed = listedSermons(rows).slice(0, MAX_TUTOR_SERMONS - 1);
    const told = sermonsForTutor(listed, themes);
    const mlj: TutorSermon = { id: MLJ_ID, source: MLJ_SOURCE, title: MLJ_TITLE, preacher: MLJ_PREACHER, ref: titleOf(place.book, place.chapter) };
    return { rows: [...listed, mljRow(place)], told: { ...told, rows: [...told.rows, mlj] } };
  } catch (error) {
    console.warn(`could not read the sermons of the place for the tutor: ${error instanceof Error ? error.message : String(error)}`);
    return undefined;
  }
}


/** What the tutor asks the app to find (mw-qtu3zvz.287, a `find-sermon` link): the source as he or the picture says it ('Spurgeon', or a source's own id), a number ('783', 'No. 783') and the words of a title; any of them. */
export interface SermonQuery {
  source?: string;
  number?: string;
  title?: string;
}

/** Text as it is compared: no accents or case, letters and digits in single-space words. */
const fold = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** Words that say nothing of which sermon (the word 'sermon' itself, the 'No.' of a number). */
const FILLER = new Set(['the', 'an', 'of', 'and', 'to', 'in', 'on', 'for', 'sermon', 'no', 'number']);

/** A word of a name or a title as it is matched: the plural's s is not told (Deathbed, Deathbeds). */
const stem = (word: string): string => (word.length > 3 && word.endsWith('s') ? word.slice(0, -1) : word);

/** The words of `text` that tell one sermon or source from another. */
const wordsOf = (text: string | undefined): string[] =>
  fold(text ?? '')
    .split(' ')
    .filter((word) => word.length > 1)
    .map(stem)
    .filter((word) => !FILLER.has(word));

/** The number as the row's id writes it: 'No. 783', '#783' and 'number 783' are '783'; undefined for nothing usable. */
function numberOf(said: string | undefined): string | undefined {
  const bare = (said ?? '').trim().replace(/^(?:no\.?|number|#)\s*/i, '').trim().toLowerCase();
  return /^[\p{L}\p{N}._-]{1,40}$/u.test(bare) ? bare : undefined;
}

/**
 * The one row among `rows` that `query` names, or undefined (nothing fits, or two fit equally well: a link is never a guess). A number is a row's id or the 'No. 783' its title ends with (never the front of a longer
 * number) and decides alone: the title a page prints beside a number is as often its heading as the sermon's, so a title only chooses between rows of the same number. A title alone is each of its words among the
 * row's title's, best when it is the whole title, then its beginning.
 */
export function pickSermon<R extends LinkRow>(rows: readonly R[], query: SermonQuery): R | undefined {
  const number = numberOf(query.number);
  const asked = wordsOf(query.title);
  const wholeTitle = fold(query.title ?? '');
  if (number === undefined && asked.length === 0) return undefined;
  const ranked: { row: R; rank: number }[] = [];
  for (const row of rows) {
    const title = new Set(wordsOf(row.title));
    if (number !== undefined) {
      const byId = row.id.toLowerCase() === number;
      const byNo = /^\d+$/.test(number) && new RegExp(`\\b(?:no\\.?|number|#)\\s*${number}(?!\\d)`, 'i').test(row.title);
      if (byId || byNo) ranked.push({ row, rank: byId ? 0 : 1 });
    } else {
      if (!asked.every((word) => title.has(word))) continue;
      const core = fold(row.title).replace(/ no \d+$/, '');
      ranked.push({ row, rank: core === wholeTitle ? 0 : core.startsWith(wholeTitle) ? 1 : 2 });
    }
  }
  if (ranked.length === 0) return undefined;
  const best = Math.min(...ranked.map((r) => r.rank));
  let top = new Map(ranked.filter((r) => r.rank === best).map((r) => [`${r.row.source}:${r.row.id}`, r.row]));
  // one number in two sources: the title he gave, if it fits one of them, chooses
  if (top.size > 1 && number !== undefined && asked.length > 0) {
    const fits = [...top].filter(([, row]) => wordsOf(row.title).some((word) => asked.includes(word)));
    if (fits.length > 0) top = new Map(fits);
  }
  return top.size === 1 ? [...top.values()][0] : undefined;
}

/** The most book files a search with no source named reads (the free sources only: a name or a number is far likelier to be of one of them); a source he names is read whole. */
const UNNAMED_SOURCES = 6;

/**
 * Looks a sermon up by the number or title he or a picture gave (mw-qtu3zvz.287): in the bundled index of the sermon sources that are On (the one he names, by its id or by its name or preacher as he says it: 'Spurgeon'; none
 * named, the free sources), then in the sermon index service's search when it answers. A source that is Off is never read, and a source he names that is not On finds nothing. Never throws; undefined where nothing, or no one sermon, fits.
 */
export async function findSermon(query: SermonQuery): Promise<LinkRow | undefined> {
  try {
    if (numberOf(query.number) === undefined && wordsOf(query.title).length === 0) return undefined;
    await loadKnownSermonSources().catch(() => undefined);
    const [bundled, service] = await Promise.all([enabledSources(), enabledServiceSources()]);
    const named = wordsOf(query.source);
    const sayable = (source: { id: string; name: string; by?: string }) => {
      const known = new Set(wordsOf(`${source.id} ${source.name} ${source.by ?? ''}`));
      return named.every((word) => known.has(word));
    };
    const naming = named.length > 0;
    const reads = naming ? bundled.filter(sayable) : bundled.filter((source) => source.resources === undefined).slice(0, UNNAMED_SOURCES);
    if (naming && reads.length === 0 && !service.some(sayable)) return undefined;
    const onIds = new Set([...bundled, ...service].filter((source) => !naming || sayable(source)).map((source) => source.id));
    const files = await Promise.all(
      reads.flatMap((source) => BOOKS.map((book) => (source.sermonsInBook ? source.sermonsInBook(book.code).catch(() => []) : Promise.resolve([])))),
    );
    const found = pickSermon(files.flat(), query);
    if (found || !sermonsServiceKnown()) return found;
    const owned = await ownedResources();
    const hits = await search([query.source, query.title, query.number].filter((part) => part).join(' ')).catch(() => []);
    const rows = hits.flatMap((hit) => (onIds.has(hit.source) && (hit.url === null || addressOffered(hit.url, owned)) ? [linkRowOfHit(hit)] : [])).filter((row): row is LinkRow => row !== undefined);
    return pickSermon(rows, query);
  } catch (error) {
    console.warn(`could not look a sermon up for the tutor: ${error instanceof Error ? error.message : String(error)}`);
    return undefined;
  }
}
