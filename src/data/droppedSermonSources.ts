// src/data/droppedSermonSources.ts — the sermon sources Lampas no longer lists whatever the sermon index service still sends (Brookfield First's, whose collection and use were let go on 2026-12-21: the Governor's word in mw-qtu3zvz.317).
// The one place the id is named: the service client (src/services/sermons.ts) drops its rows, hits, topics and source line, and the kept list of sources (src/data/repositories/sermonSources.ts) drops what an older version kept.

/** The ids of the sources that are never shown, listed, asked for or counted. */
const DROPPED: readonly string[] = ['brookfield'];

/** Whether `id` is a source that is dropped. */
export const isDroppedSource = (id: string): boolean => DROPPED.includes(id);
