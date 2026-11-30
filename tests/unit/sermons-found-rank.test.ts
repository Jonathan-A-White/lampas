// The Sermons sheet's search ranks what it found by nearness to the open place (mw-qtu3zvz.66, PROVISIONAL tier order, the Governor to confirm): a sermon on the open verse, then one on its pericope, then one on its
// chapter, then one on a theme of the verse, then the rest in the service's order; within a tier the old order stands.
import { describe, expect, it } from 'vitest';
import { buildFound, foundTier, rankHits, type FoundEntry, type FoundRankContext } from '../../src/sermons/foundRank';
import type { ThemeSermons } from '../../src/sermons/useSermons';
import type { SermonRow } from '../../src/sermons/types';
import type { ServiceHit, ServiceThemeSermon } from '../../src/services/sermons';

const sermon = (id: string, title: string, ref: string | null): ServiceHit => ({ kind: 'sermon', source: 's', id, title, ref, url: `https://x.test/${id}`, rank: 1 });
const theme = (source: string, id: string, title: string): ServiceHit => ({ kind: 'theme', source, id, title, ref: null, url: null, rank: 1 });
const ids = (hits: ServiceHit[]): string[] => hits.map((h) => h.id);

// 2 Peter 3:14, under the heading that runs from 3:14 to 3:18 (his pericope), with a theme of the verse
const context: FoundRankContext = {
  place: { book: '2pe', chapter: 3, from: 14, to: 14 },
  pericope: { first: 11, last: 18 },
  themes: new Set(['thompson:diligence']),
  themeSermons: new Set(),
};

describe('rankHits: a match near the open place comes before a general one', () => {
  const general = sermon('g1', 'College Education for Men of Business', null);
  const general2 = sermon('g2', 'The Gospel for Busy People, Part 1', '1Cor.1.1');
  const chapterOnly = sermon('c1', 'Business of the Day', '2Pet.3.3');
  const pericopeOnly = sermon('p1', 'Business Until He Comes', '2Pet.3.11-2Pet.3.12');
  const onVerse = sermon('v1', 'Business in Peace', '2Pet.3.14');
  const diligence = theme('thompson', 'diligence', 'Business Life: Business Virtues: Diligence');
  const otherTheme = theme('thompson', 'trade', 'Trade');

  it('puts the verse, then the pericope, then the chapter, then a theme of the verse, then the rest', () => {
    const hits = [general, general2, diligence, otherTheme, chapterOnly, pericopeOnly, onVerse];
    expect(ids(rankHits(hits, context))).toEqual(['v1', 'p1', 'c1', 'diligence', 'g1', 'g2', 'trade']);
  });

  it('keeps the old order within a tier', () => {
    const a = sermon('a', 'A', '2Pet.3.14');
    const b = sermon('b', 'B', '2Pet.3.13-2Pet.3.15');
    const c = sermon('c', 'C', '2Pet.3.1');
    const d = sermon('d', 'D', '2Pet.3.2');
    expect(ids(rankHits([d, c, b, a], context))).toEqual(['b', 'a', 'd', 'c']);
  });

  it('counts a sermon its theme lists as on a theme of the verse', () => {
    const viaTheme = sermon('t1', 'Via a theme', '1Cor.1.1');
    const ranked = rankHits([general, viaTheme], { ...context, themeSermons: new Set(['s:t1']) });
    expect(ids(ranked)).toEqual(['t1', 'g1']);
  });

  it('gives today\'s order unchanged for a query that matches nothing near the verse', () => {
    const hits = [general, general2, otherTheme, sermon('x', 'Elsewhere', 'Rom.5.8')];
    expect(rankHits(hits, context)).toEqual(hits);
  });

  it('has no verse or pericope tier for a whole chapter, and sorts its sermons as the chapter', () => {
    const whole: FoundRankContext = { ...context, place: { book: '2pe', chapter: 3 }, pericope: undefined };
    expect(foundTier(onVerse, whole)).toBe(foundTier(chapterOnly, whole));
    expect(ids(rankHits([general, chapterOnly], whole))).toEqual(['c1', 'g1']);
  });

  it('reads a passage place: a sermon on any of its verses is on the verse', () => {
    const passage: FoundRankContext = { ...context, place: { book: '2pe', chapter: 3, from: 14, to: 16 } };
    expect(foundTier(sermon('z', 'Z', '2Pet.3.16'), passage)).toBe(foundTier(onVerse, passage));
    expect(foundTier(sermon('y', 'Y', '2Pet.3.17'), passage)).toBeGreaterThan(foundTier(onVerse, passage));
  });

  it('does not take another book\'s same chapter number for the chapter', () => {
    expect(foundTier(sermon('o', 'O', '1Pet.3.14'), context)).toBe(foundTier(general, context));
  });

  it('knows a pericope it could not read as none', () => {
    expect(foundTier(pericopeOnly, { ...context, pericope: undefined })).toBe(foundTier(chapterOnly, context));
  });

  it('does not throw on a reference it cannot read', () => {
    expect(foundTier(sermon('b', 'Bad', 'Nonsense.1.1'), context)).toBe(foundTier(general, context));
  });
});

// mw-qtu3zvz.241 (folds .78 and .79): Found is built once, from the rows the sheet already lists and the service's 50
const own = (id: string, title: string, chapter: number, from: number, to = from): SermonRow => ({ id, source: 's', title, ref: { book: '2pe', chapter, from, to }, role: 'text', open: { url: `https://x.test/${id}` }, opensIn: 'web' });
const titles = (entries: FoundEntry[]): string[] => entries.map((e) => (e.kind === 'sermon' ? e.row.title : e.title));
const NONE = { here: [], chapter: [], same: [] };

describe('buildFound: the sheet\'s own rows that match come first (mw-qtu3zvz.78)', () => {
  // the service's 50 for 'grace', none on 2 Peter 3
  const fifty = Array.from({ length: 50 }, (_, i) => sermon(`g${i}`, `Grace ${i}`, 'Rom.5.1'));
  const growth = own('growth', 'Growth in Grace', 3, 18);

  it('lists "Growth in Grace" (2Pet.3.18, on the open chapter) first when the service answers 50 others', () => {
    const built = buildFound({ hits: fifty, own: { ...NONE, chapter: [growth] }, query: 'grace', context, lists: new Map() });
    expect(titles(built.entries)[0]).toBe('Growth in Grace');
    expect(built.entries).toHaveLength(51);
  });

  it('puts the sheet\'s row first within its tier, before a service hit of the same tier', () => {
    const viaService = sermon('c1', 'Grace of the Day', '2Pet.3.3');
    const built = buildFound({ hits: [viaService], own: { ...NONE, chapter: [growth] }, query: 'grace', context, lists: new Map() });
    expect(titles(built.entries)).toEqual(['Growth in Grace', 'Grace of the Day']);
  });

  it('leaves a sheet row whose title lacks a query word out, reads case and accents loosely, and lists a sermon the service also gave once', () => {
    const other = own('other', 'The Armour of God', 3, 2);
    const same = sermon('growth', 'Growth in Grace', '2Pet.3.18');
    const built = buildFound({ hits: [same], own: { ...NONE, chapter: [growth, other] }, query: '  GRÂCE growth ', context, lists: new Map() });
    expect(titles(built.entries)).toEqual(['Growth in Grace']);
  });

  it('puts, for each tier (verse, pericope, chapter, theme), a sheet row whose title has the query words before the general hits', () => {
    const rows = {
      here: [own('v', 'Grace on the Verse', 3, 14)],
      chapter: [own('p', 'Grace in the Pericope', 3, 11, 12), own('c', 'Grace in the Chapter', 3, 3)],
      same: [{ ...own('t', 'Grace via a Theme', 1, 1), ref: undefined, role: undefined }],
    };
    const built = buildFound({ hits: fifty, own: rows, query: 'grace', context, lists: new Map() });
    expect(titles(built.entries).slice(0, 4)).toEqual(['Grace on the Verse', 'Grace in the Pericope', 'Grace in the Chapter', 'Grace via a Theme']);
    expect(built.entries).toHaveLength(54);
  });
});

describe('buildFound: a theme says whether its ask failed, found none or has sermons (mw-qtu3zvz.77, .79)', () => {
  const business = theme('thompson', 'diligence', 'Business Life: Business Virtues: Diligence');
  const trade = theme('thompson', 'trade', 'Trade');
  const lists = (...entries: [string, ThemeSermons][]): ReadonlyMap<string, ThemeSermons> => new Map(entries);
  const row: ServiceThemeSermon = { source: 's', id: 'r', title: 'A Sermon', preacher: null, date: null, url: 'https://x.test/r', alt_url: null, kind: 'sermon', ref: null, role: null, width: null, theme: { source: 'thompson', topic: 'diligence', label: 'Diligence', part: null, part_label: null } };

  it('lists a theme on the verse\'s Themes line with no sermons above the general ones, as none', () => {
    const general = sermon('g1', 'College Education for Men of Business', null);
    const built = buildFound({ hits: [general, business], own: NONE, query: 'Business', context, lists: lists(['thompson:diligence', { status: 'found', rows: [], total: 0 }]) });
    expect(titles(built.entries)).toEqual(['Business Life: Business Virtues: Diligence', 'College Education for Men of Business']);
    expect(built.entries[0]).toMatchObject({ kind: 'theme', state: { status: 'none' } });
  });

  it('leaves a theme that is not on the verse\'s Themes line and has no sermons out', () => {
    const built = buildFound({ hits: [trade], own: NONE, query: 'trade', context, lists: lists(['thompson:trade', { status: 'found', rows: [], total: 0 }]) });
    expect(built.entries).toEqual([]);
    expect(built.asking).toBe(false);
  });

  it('keeps a theme whose ask failed, whatever theme it is, as failed', () => {
    const built = buildFound({ hits: [trade], own: NONE, query: 'trade', context, lists: lists(['thompson:trade', { status: 'failed' }]) });
    expect(built.entries).toEqual([expect.objectContaining({ kind: 'theme', state: { status: 'failed' } })]);
  });

  it('says the answer\'s total, not the page: 120 sermons with 1 row listed', () => {
    const built = buildFound({ hits: [business], own: NONE, query: 'business', context, lists: lists(['thompson:diligence', { status: 'found', rows: [row], total: 120 }]) });
    expect(built.entries[0]).toMatchObject({ kind: 'theme', state: { status: 'has', total: 120 } });
  });

  it('holds back a theme still being asked, and says it is asking', () => {
    const built = buildFound({ hits: [business], own: NONE, query: 'business', context, lists: lists(['thompson:diligence', { status: 'asking' }]) });
    expect(built.entries).toEqual([]);
    expect(built.asking).toBe(true);
  });
});

describe('foundTier: every theme hit on the open place\'s Themes line is a theme of the verse (mw-qtu3zvz.79)', () => {
  it('is tier 3 whether or not it has sermons, and a theme not on the line is a general match', () => {
    for (const id of ['diligence', 'prudence', 'zeal']) expect(foundTier(theme('thompson', id, id), { ...context, themes: new Set(['thompson:diligence', 'thompson:prudence', 'thompson:zeal']) })).toBe(3);
    expect(foundTier(theme('thompson', 'trade', 'Trade'), context)).toBe(4);
  });
});
