// src/sermons/foundRank.ts — what the Sermons sheet's 'Found' holds and in what order (mw-qtu3zvz.66, his words 2026-11-11: "anything matching the verse or pericope or chapter in question and it's themes should rank over a general
// search"). PROVISIONAL, the Governor to confirm: a sermon on the open verse, then one on its pericope, then one on its chapter, then one on a theme of the verse, then the rest; within a tier the service's order stands.
import type { ServiceHit } from '../services/sermons';
import { canonVerses, linkRowOf, linkRowOfHit, type LinkRow } from './merge';
import { parseOsisRef } from './osis';
import { overlaps, touches } from './sermonsFor';
import type { SermonPlace, SermonRef, SermonRow, ThemeRow } from './types';
import type { ThemeSermons } from './useSermons';

export interface FoundRankContext {
  place: SermonPlace;
  /** the verses of the section the open verse stands under (the MSB heading's passage), once read; none for a chapter or a verse under no heading */
  pericope?: { first: number; last: number };
  /** the topics of the verse or passage, '<theme source>:<topic>' each (its Themes line) */
  themes: ReadonlySet<string>;
  /** the sermons on the same theme as the place, '<source>:<id>' each ('On the same theme') */
  themeSermons: ReadonlySet<string>;
}

/** 0 on the open verse (or passage), 1 on its pericope, 2 on its chapter, 3 on a theme of the verse, 4 a general match. */
export function foundTier(hit: ServiceHit, context: FoundRankContext): number {
  if (hit.kind === 'theme') return context.themes.has(`${hit.source}:${hit.id}`) ? 3 : 4;
  const parsed = hit.ref ? parseOsisRef(hit.ref, canonVerses) : undefined;
  return tierOfParts(parsed?.ok ? parsed.parts : [], hit, context);
}

/** The tier of a sermon from the parts of its preaching text (0, 1 or 2 where one stands near the place), else 3 if its theme is the place's, else 4. */
function tierOfParts(all: readonly SermonRef[], sermon: { source: string; id: string }, context: FoundRankContext): number {
  const { place } = context;
  const parts = all.filter((part) => part.book === place.book);
  if (place.from !== undefined) {
    const to = place.to ?? place.from;
    if (parts.some((part) => overlaps(part, place.chapter, place.from!, to))) return 0;
    const { pericope } = context;
    if (pericope && parts.some((part) => overlaps(part, place.chapter, pericope.first, pericope.last))) return 1;
  }
  if (parts.some((part) => touches(part, place.chapter))) return 2;
  return context.themeSermons.has(`${sermon.source}:${sermon.id}`) ? 3 : 4;
}

/** The hits nearest the open place first; a tier keeps the order it came in. */
export function rankHits(hits: readonly ServiceHit[], context: FoundRankContext): ServiceHit[] {
  return hits
    .map((hit, at) => ({ hit, at, tier: foundTier(hit, context) }))
    .sort((a, b) => a.tier - b.tier || a.at - b.at)
    .map((entry) => entry.hit);
}

/** The rows the sheet itself already lists (the open verse's, the chapter's and 'On the same theme'), which Found reads before the service's 50 (mw-qtu3zvz.78). */
export interface OwnRows {
  here: readonly SermonRow[];
  chapter: readonly SermonRow[];
  same: readonly ThemeRow[];
}

/** How a theme of Found stands: its sermons could not be asked, it has none, or it has `total` of them (the answer's own total, which may be more than the `rows` the page listed). */
export type FoundThemeState = { status: 'failed' } | { status: 'none' } | { status: 'has'; total: number; rows: LinkRow[] };

/** One row of Found: a sermon that opens where it lives, or a theme with how it stands. */
export type FoundEntry = { kind: 'sermon'; row: LinkRow } | { kind: 'theme'; source: string; id: string; title: string; state: FoundThemeState };

export interface FoundInput {
  /** the service's search hits (its 50), with any theme he has hidden already left out */
  hits: readonly ServiceHit[];
  own: OwnRows;
  /** the words typed */
  query: string;
  context: FoundRankContext;
  /** the sermons of each theme hit, '<theme source>:<topic>' each */
  lists: ReadonlyMap<string, ThemeSermons>;
}

function themeState(list: ThemeSermons): FoundThemeState {
  if (list.status !== 'found') return { status: 'failed' };
  const rows = list.rows.flatMap((row) => linkRowOf(row) ?? []);
  return rows.length > 0 ? { status: 'has', total: Math.max(list.total, rows.length), rows } : { status: 'none' };
}

const plain = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Whether every word of the query is in the title, whatever the case or the accents. */
function titled(query: string, title: string): boolean {
  const words = plain(query).split(/\s+/).filter((word) => word !== '');
  const text = plain(title);
  return words.length > 0 && words.every((word) => text.includes(word));
}

/**
 * Found, built once (mw-qtu3zvz.241): the sheet's own sermons whose titles hold the query words, and the service's 50 hits, in the order of foundTier (the verse, its pericope, its chapter, a theme of the verse, the rest); within a tier the sheet's own
 * rows come first, then the service's in its order, and a sermon is listed once. A theme hit says how it stands: its sermons could not be asked (`failed`), it has none (`none`, offered only when it is on the open place's Themes line: a theme of the verse),
 * or it has `total` (the answer's, not the page). A theme still being asked is held back and `asking` says so. The hit of a theme may stand in the service's answer only: nothing here reads a hidden theme (the caller leaves it out of `hits`).
 */
export function buildFound({ hits, own, query, context, lists }: FoundInput): { entries: FoundEntry[]; asking: boolean } {
  type Placed = { entry: FoundEntry; tier: number; order: number };
  const placed: Placed[] = [];
  const seen = new Set<string>();
  let order = 0;
  // a row of the open verse is on the verse; the others are placed by their preaching text, and a sermon of 'On the same theme' with none is on a theme of the verse
  for (const [rows, onVerse] of [[own.here, true], [own.chapter, false], [own.same, false]] as const) {
    for (const row of rows) {
      const key = `${row.source}:${row.id}`;
      if (seen.has(key) || !titled(query, row.title)) continue;
      seen.add(key);
      const tier = onVerse ? 0 : row.ref ? tierOfParts([row.ref], row, context) : 3;
      placed.push({ entry: { kind: 'sermon', row }, tier, order: order++ });
    }
  }
  let asking = false;
  for (const hit of hits) {
    const tier = foundTier(hit, context);
    if (hit.kind === 'theme') {
      const list = lists.get(`${hit.source}:${hit.id}`);
      if (list === undefined || list.status === 'asking') {
        asking = true;
        continue;
      }
      const state = themeState(list);
      if (state.status === 'none' && tier !== 3) continue;
      placed.push({ entry: { kind: 'theme', source: hit.source, id: hit.id, title: hit.title, state }, tier, order: 1e6 + order++ });
      continue;
    }
    const key = `${hit.source}:${hit.id}`;
    const row = linkRowOfHit(hit);
    if (!row || seen.has(key)) continue;
    seen.add(key);
    placed.push({ entry: { kind: 'sermon', row }, tier, order: 1e6 + order++ });
  }
  return { entries: placed.sort((a, b) => a.tier - b.tier || a.order - b.order).map((p) => p.entry), asking };
}
