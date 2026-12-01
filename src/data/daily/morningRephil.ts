// src/data/daily/morningRephil.ts — Morning RePhil, Brookfield First's devotional with Pastor Phil (mw-qtu3zvz.15): the episode list bundled from sermon-index's data/morning-rephil.jsonl
// (data/daily/morning-rephil.json, scripts/morning-rephil-build.ts; oldest first; the Subsplash share link opens on Android, iPhone and a desktop browser, and no YouTube address is kept)
// and the PURE choice of the day's episode; online the sermon index service's GET /v1/rephil adds the newest (src/services/rephilFeed.ts, mw-r9xo1pj.24: merged here, by episode, so a new one shows with no app release). The episodes he has heard are kept on the device (dailyStore.ts getHeard); the order is Settings > Daily > Morning RePhil order.
import episodes from '../../../data/daily/morning-rephil.json';
import { MORNING_REPHIL, RANDOM, SLOT_IDS, backupDevotional, devotionalForDay, tickedDevotionals, type DrawSources, type Devotional, type SlotId, type SlotSettings } from './devotionals';

export interface Episode {
  /** the share link's code: how the device remembers it was heard */
  id: string;
  /** the number the church's title prints; null where the title prints none */
  number: number | null;
  title: string;
  /** the day it was posted, 'YYYY-MM-DD' */
  date: string;
  /** the Subsplash share link, the episode's one address */
  share: string;
  /** the episode's YouTube video id where the list knows it (mw-r9xo1pj.1); only the YouTube history import reads it, to match a watched video */
  youtube?: string;
}

/** Which episode is the next: the oldest one he has not heard (from the first), or the newest one. */
export type EpisodeOrder = 'oldest' | 'newest';

export const DEFAULT_ORDER: EpisodeOrder = 'oldest';

/** The episodes bundled with the app, oldest first. */
export const EPISODES: readonly Episode[] = episodes;

const SHARE = /^https:\/\/brookfieldfirst\.subspla\.sh\/([A-Za-z0-9]+)$/;
const VIDEO = /^[A-Za-z0-9_-]{6,}$/;

/** The episodes of GET /v1/rephil's answer (rows of {number, title, date, share, video}; each may be null). A row's id is its share link's code, as the bundled list's is; an episode the church has not yet given a Subsplash link
 *  (the newest, seen first on YouTube) is opened at its YouTube video and its id is 'yt:<video>'. The number is kept only where the title prints it (as the bundled list does). A row that is not that shape, or that has
 *  no way to open it, is left out; anything that is not a list is no episode at all. The video id is kept only to match a YouTube watch history, and only for as long as the day's answer is. */
export function serviceEpisodes(raw: unknown): Episode[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((row: unknown): Episode[] => {
    if (typeof row !== 'object' || row === null) return [];
    const { title, date, share, video } = row as Record<string, unknown>;
    if (typeof title !== 'string' || typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
    const code = typeof share === 'string' ? SHARE.exec(share)?.[1] : undefined;
    const youtube = typeof video === 'string' && VIDEO.test(video) ? video : undefined;
    const printed = /#(\d+)/.exec(title)?.[1];
    const number = printed ? Number(printed) : null;
    if (code) return [{ id: code, number, title, date, share: share as string, ...(youtube ? { youtube } : {}) }];
    if (youtube) return [{ id: `yt:${youtube}`, number, title, date, share: `https://www.youtube.com/watch?v=${youtube}`, youtube }];
    return [];
  });
}

/** The bundled list and the service's, as one list oldest first (by date, then number): the newest wins, so a service row replaces the bundled row of the same id, or of the same episode number. A service row with
 *  no Subsplash link never takes the place of a bundled row that has one (it only gives it the video id), so what he has heard stays heard. */
export function mergeEpisodes(bundled: readonly Episode[], service: readonly Episode[]): Episode[] {
  const out = [...bundled];
  for (const row of service) {
    const at = out.findIndex((e) => e.id === row.id || (row.number !== null && e.number === row.number));
    if (at < 0) out.push(row);
    else if (row.id.startsWith('yt:') && !out[at].id.startsWith('yt:')) out[at] = { ...out[at], ...(row.youtube ? { youtube: row.youtube } : {}) };
    else out[at] = row;
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || (a.number ?? 0) - (b.number ?? 0));
}

let live: readonly Episode[] = EPISODES;
const listeners = new Set<() => void>();

/** The episodes now: the bundled list, and the service's newest once rephilFeed.ts has them. Every reader that is given no list takes this one. */
export const currentEpisodes = (): readonly Episode[] => live;

/** True once the service's episodes are in the list (it has answered, today or on an earlier day and the answer is kept); false while the list is the bundled one alone (offline, no service). */
export const serviceHasAnswered = (): boolean => live !== EPISODES;

/** Puts the service's episodes in (none puts the bundled list alone) and tells whoever listens (useEpisodes). */
export function setServiceEpisodes(service: readonly Episode[]): void {
  live = service.length === 0 ? EPISODES : mergeEpisodes(EPISODES, service);
  listeners.forEach((l) => l());
}

/** For React's useSyncExternalStore: the list changes when setServiceEpisodes puts new episodes in. */
export function subscribeEpisodes(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

/** The episodes in the order asked for. */
export const orderedEpisodes = (order: EpisodeOrder, list: readonly Episode[] = currentEpisodes()): Episode[] => (order === 'newest' ? [...list].reverse() : [...list]);

/** Whether `id` names `e`: its own id, or the 'yt:<video>' id it had before the service gave it a Subsplash link (the video id is kept on the row beside the new id). */
export const isEpisode = (e: Episode, id: string | undefined): boolean => id !== undefined && (e.id === id || (e.youtube !== undefined && id === `yt:${e.youtube}`));

/** Whether `e` is heard (or seen): by its id, or by the 'yt:<video>' id a mark made before its Subsplash link came, so the mark is not lost when the id changes. */
export const isHeard = (heard: ReadonlySet<string>, e: Episode): boolean => heard.has(e.id) || (e.youtube !== undefined && heard.has(`yt:${e.youtube}`));

/** The first episode in `order` that is not in `heard`; undefined once every one is heard. */
export const nextEpisode = (order: EpisodeOrder, heard: ReadonlySet<string>, list: readonly Episode[] = currentEpisodes()): Episode | undefined => orderedEpisodes(order, list).find((e) => !isHeard(heard, e));

/** Whether any episode is still unheard (the test for Random to draw Morning RePhil at all). */
export const hasUnheard = (heard: ReadonlySet<string>, list: readonly Episode[] = currentEpisodes()): boolean => list.some((e) => !isHeard(heard, e));

/** The episode Today shows: the one kept for the day (what he played or Another chose) while it is in the list, even though it is heard now; else the next unheard one. */
export function episodeForDay(order: EpisodeOrder, heard: ReadonlySet<string>, kept: string | undefined, list: readonly Episode[] = currentEpisodes(), taken: ReadonlySet<string> = NONE): Episode | undefined {
  const own = kept === undefined ? undefined : list.find((e) => isEpisode(e, kept));
  return (own && !taken.has(own.id) ? own : undefined) ?? nextEpisode(order, withTaken(heard, taken), list);
}

const NONE: ReadonlySet<string> = new Set();

/** `heard` with the episodes `taken` by another slot's row: for choosing, they are as good as heard. */
const withTaken = (heard: ReadonlySet<string>, taken: ReadonlySet<string>): ReadonlySet<string> => (taken.size === 0 ? heard : new Set([...heard, ...taken]));

/** Another: the next unheard episode after `current` in `order`, going round to the start, never `current` itself; undefined when no other is unheard. */
export function anotherEpisode(order: EpisodeOrder, heard: ReadonlySet<string>, current: string | undefined, list: readonly Episode[] = currentEpisodes()): Episode | undefined {
  const ordered = orderedEpisodes(order, list);
  const at = ordered.findIndex((e) => isEpisode(e, current));
  for (let step = 1; step <= ordered.length; step++) {
    const e = ordered[(at + step + ordered.length) % ordered.length];
    if (!isEpisode(e, current) && !isHeard(heard, e)) return e;
  }
  return undefined;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;

/** 'November 13, 2026' for '2026-11-13': read from the text, so no zone moves the day. */
export function episodeDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

/** What Today's devotional piece is: `devotional` is the one shown; `episode` is the Morning RePhil episode when it is Morning RePhil and one is left to see; `backup` is true when every episode is
 *  seen and `devotional` is the backup devotional in its place (the piece keeps a way to start again). Morning RePhil with every episode seen and no backup to open (Logos Off) is Morning RePhil with no episode. */
export interface TodaysDevotional {
  devotional: Devotional;
  episode?: Episode;
  backup?: true;
}

export interface TodaysDevotionalInput {
  choice: string;
  ticked: readonly string[];
  date: Date;
  /** what Another drew for the day, while Which devotional is Random */
  pick?: string;
  /** the episode kept for the day (played, or Another's choice) */
  kept?: string;
  heard: ReadonlySet<string>;
  order: EpisodeOrder;
  /** Settings > Daily > When all Morning RePhil are seen: a Logos devotional's id */
  backup: string;
  /** whether the Logos source is on: Logos is On AND 'Logos devotionals' is On (Settings > Daily > Devotional sources, mw-r9xo1pj.4; src/settings/devotionalSources.ts) */
  logosOn: boolean;
  /** whether Brookfield First is On there; absent reads as On */
  rephilOn?: boolean;
  list?: readonly Episode[];
  /** the ids of the episodes another slot's row shows (mw-r9xo1pj.22): this one never takes them, for its own keeping or its next unheard one */
  taken?: ReadonlySet<string>;
  /** the ids of the devotionals another slot shows or has chosen (mw-r9xo1pj.37): Random draws from the rest of its draw */
  avoid?: ReadonlySet<string>;
}

/** The devotional Today shows (mw-r9xo1pj.2): the day's devotional as devotionalForDay draws it, but with Logos Off, or 'Logos devotionals' Off, only Morning RePhil (a Logos book opens nothing then, so none is drawn or shown: undefined);
 *  Morning RePhil with no episode left to see is the backup devotional while Logos is On. A newly published episode in `list` takes over from the backup at once. */
export function devotionalToday({ choice, ticked, date, pick, kept, heard, order, backup, logosOn, rephilOn = true, list = currentEpisodes(), taken = NONE, avoid = NONE }: TodaysDevotionalInput): TodaysDevotional | undefined {
  const devotional = devotionalForDay(choice, ticked, date, pick, hasUnheard(withTaken(heard, taken), list), { logos: logosOn, rephil: rephilOn }, avoid);
  if (devotional.kind !== 'rephil') return logosOn ? { devotional } : undefined;
  const episode = episodeForDay(order, heard, kept, list, taken);
  if (episode) return { devotional, episode };
  return logosOn ? { devotional: backupDevotional(backup), backup: true } : { devotional: MORNING_REPHIL };
}


/** What one slot keeps for the day (src/data/daily/dailyStore.ts SlotDay): Another's devotional and the episode kept. */
export interface SlotKept {
  pick?: string;
  rephil?: string;
}

/** What Today draws for each slot that is On (mw-r9xo1pj.22): the slot's devotional as devotionalToday gives it, and two slots on Morning RePhil never show the same episode: an episode a slot keeps for the day (played, or
 *  Another's choice) is its own first, in the order Morning, Midday, Evening, and each of the others takes the next unheard one after the episodes already shown. A slot Off, or that draws nothing (Logos Off, a Logos book
 *  chosen), is not in the answer. */
export function devotionalsToday({ slots, kept, date, heard, sources, list = currentEpisodes() }: { slots: Record<SlotId, SlotSettings>; kept: Partial<Record<SlotId, SlotKept>>; date: Date; heard: ReadonlySet<string>; sources: DrawSources; list?: readonly Episode[] }): Partial<Record<SlotId, TodaysDevotional>> {
  const input = (id: SlotId, taken: ReadonlySet<string>, avoid: ReadonlySet<string> = NONE): TodaysDevotionalInput => {
    const slot = slots[id];
    return { choice: slot.choice, ticked: tickedDevotionals(slot.draw), date, pick: kept[id]?.pick, kept: kept[id]?.rephil, heard, order: slot.order, backup: slot.backup, logosOn: sources.logos, rephilOn: sources.rephil, list, taken, avoid };
  };
  const on = SLOT_IDS.filter((id) => slots[id].on);
  // what a slot has fixed: the devotional it names, or on Random the one Another drew for it (a Random slot draws round these, and round what an earlier slot shows)
  const fixedBy = (id: SlotId): string | undefined => (slots[id].choice !== RANDOM ? slots[id].choice : kept[id]?.pick);
  const avoidFor = (id: SlotId, shown: Partial<Record<SlotId, TodaysDevotional>>): ReadonlySet<string> => {
    const ids = new Set<string>();
    for (const other of on) {
      if (other === id) continue;
      const fixed = fixedBy(other);
      if (fixed !== undefined) ids.add(fixed);
      const was = shown[other];
      if (was) ids.add(was.devotional.id);
    }
    return ids;
  };
  // first the episodes the slots keep: the earlier slot has it, a later one that kept the same lets it go
  const owner = new Map<string, SlotId>();
  const shown: Partial<Record<SlotId, TodaysDevotional>> = {};
  for (const id of on) {
    const one = devotionalToday(input(id, NONE));
    const own = one?.episode !== undefined && kept[id]?.rephil !== undefined && isEpisode(one.episode, kept[id]?.rephil) ? one.episode : undefined;
    if (own && !owner.has(own.id)) owner.set(own.id, id);
  }
  const takenFor = (id: SlotId): ReadonlySet<string> => new Set([...owner].filter(([, who]) => who !== id).map(([episode]) => episode));
  for (const id of on) {
    const one = devotionalToday(input(id, takenFor(id), avoidFor(id, shown)));
    if (!one) continue;
    shown[id] = one;
    if (one.episode && !owner.has(one.episode.id)) owner.set(one.episode.id, id);
  }
  return shown;
}
