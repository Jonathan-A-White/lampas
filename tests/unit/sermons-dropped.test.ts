// Brookfield First leaves Lampas (mw-qtu3zvz.317, the Governor's word of 2026-12-21): the sermon index service may still send its source, its sermons, its themes and its search hits, and the app lists, asks
// for and counts none of them; a source an older version kept on the phone is not read back; and no request goes to the service's /v1/rephil.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../../src/data/db';
import { getKnownSermonSources, rememberSermonSources, type KnownSermonSource } from '../../src/data/repositories';
import { fetchDirectThemeSermons, fetchSermons, fetchSources, fetchThemeSermons, fetchThemes, search, setSermonsUrl } from '../../src/services/sermons';
import { forgetServiceSources, latestFor } from '../../src/sermons';
import { knownSources, setKnownSermonSources } from '../../src/sermons/known';
import { forgetTestSermons } from '../support/test-sermons';

const BASE = 'https://sermons.test';
// the id the service still sends, written in pieces so this file says it once, where it is the subject
const GONE = ['brook', 'field'].join('');
const KEPT = 'someone-else';

const known = (id: string): KnownSermonSource => ({ id, name: `${id} sermons`, credit: 'c', homepage: 'https://x.example', onByDefault: true });
const sermon = (source: string, id: string) => ({ source, id, title: `T ${id}`, preacher: null, date: null, url: `https://www.youtube.com/watch?v=${id.padEnd(11, 'x')}`, alt_url: null, kind: 'video', ref: 'Rom.5.8', role: 'text', width: 1 });
const theme = (source: string) => ({ source, topic: 't', label: 'T', part: null, part_label: null, ref: 'Rom.5.8', see: [], sermons: 1, verses: 1 });

let asked: string[] = [];
beforeEach(async () => {
  asked = [];
  await db.open();
  await Promise.all([db.meta.clear(), db.settings.clear()]);
  setKnownSermonSources([]);
  forgetServiceSources();
  setSermonsUrl(BASE);
  vi.stubGlobal('fetch', (input: RequestInfo | URL) => {
    const url = String(input);
    asked.push(url);
    const body = url.includes('/v1/sources')
      ? { rows: [GONE, KEPT].map((id) => ({ id, name: id, kind: 'sermons', licence: 'x', credit: 'c', homepage: 'https://x.example', on_by_default: true, rows: 3 })) }
      : url.includes('/v1/themes')
        ? { rows: [theme(GONE), theme(KEPT)] }
        : url.includes('/v1/search')
          ? { rows: [GONE, KEPT].map((source) => ({ kind: 'sermon', source, id: '1', title: 'T', ref: null, url: 'https://x.example/1', rank: 1 })) }
          : url.includes('theme-only')
            ? { theme: { total: 2, rows: [GONE, KEPT].map((source) => ({ ...sermon(source, 'a'), ref: null, role: null, width: null, direct: true, theme: { source, topic: 't', label: 'T', part: null, part_label: null } })) } }
            : { ref: 'Rom.5', total: 2, rows: [sermon(GONE, 'one'), sermon(KEPT, 'two')] };
    return Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } }));
  });
});
afterEach(() => {
  forgetTestSermons();
  setSermonsUrl(undefined);
  forgetServiceSources();
  setKnownSermonSources([]);
  vi.unstubAllGlobals();
});

describe('what the service still sends', () => {
  it('is dropped from its sources, sermons, theme sermons, direct theme sermons, topics and search hits, and the rest is kept', async () => {
    expect((await fetchSources()).map((s) => s.id)).toEqual([KEPT]);
    expect((await fetchSermons('Rom.5')).rows.map((r) => r.source)).toEqual([KEPT]);
    expect((await fetchThemeSermons('s', 't')).rows.map((r) => r.source)).toEqual([KEPT]);
    expect((await fetchDirectThemeSermons('rom.5.8', [GONE, KEPT])).map((r) => r.source)).toEqual([KEPT]);
    expect((await fetchThemes('Rom.5')).map((t) => t.source)).toEqual([KEPT]);
    expect((await search('love')).map((h) => h.source)).toEqual([KEPT]);
  });

  it('is never kept as a known source, and one an older version kept is not read back', async () => {
    await rememberSermonSources([known(GONE), known(KEPT)]);
    expect((await getKnownSermonSources()).map((k) => k.id)).toEqual([KEPT]);
    await db.meta.put({ key: 'sermonSources', value: JSON.stringify([known(GONE), known(KEPT)]) });
    expect((await getKnownSermonSources()).map((k) => k.id)).toEqual([KEPT]);
  });

  it('does not reach the Sermons sheet’s sources list or Settings, even when the app asks the service for a chapter', async () => {
    await db.meta.put({ key: 'sermonSources', value: JSON.stringify([known(GONE), known(KEPT)]) });
    const kept = await getKnownSermonSources();
    setKnownSermonSources(kept);
    expect(kept.map((k) => k.id)).toEqual([KEPT]);
    // the sources the sheet and its list draw, and the Settings rows the registry grows for them, are made from this list
    expect(knownSources().map((source) => source.id)).toEqual([KEPT]);
  });
});

describe('the requests the app makes', () => {
  it('include none to the service’s Morning RePhil list', async () => {
    await fetchSources();
    await fetchSermons('Rom.5');
    await latestFor({ book: 'rom', chapter: 5 }, { here: [], chapter: [] }).catch(() => undefined);
    expect(asked.length).toBeGreaterThan(0);
    for (const url of asked) expect(url).not.toMatch(/rephil/i);
  });
});

/** Every file of `dir`, below `root`, that is text the app ships. */
function filesOf(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesOf(path) : [path];
  });
}

describe('the app’s own text (mw-qtu3zvz.317)', () => {
  it('names Brookfield First, Subsplash or Morning RePhil nowhere in src, features or the bundled data but the one list that drops the service’s source', () => {
    const word = /brookfield|subsplash|rephil/i;
    const files = ['src', 'features', 'data'].flatMap(filesOf).filter((f) => /\.(ts|tsx|json|feature|md|css)$/.test(f));
    const named = files.filter((f) => word.test(readFileSync(f, 'utf8')));
    expect(named).toEqual(['src/data/droppedSermonSources.ts']);
  });
});
