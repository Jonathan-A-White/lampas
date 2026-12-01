// The sermons the Bible talk tells the tutor (mw-qtu3zvz.6, src/sermons/forTutor.ts): the passage's rows then those on the same theme, at most 12, a row of every source first, and the verse's themes, at most 6; nothing for a screen talk or About.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import 'fake-indexeddb/auto';
import type { Chapter } from '../../src/data/chapter';
import { findSermon, MAX_TUTOR_SERMONS, MAX_TUTOR_THEMES, pickSermon, refText, sermonsForTutor, talkSermonsFor, type ListedSermon, type TutorSermons } from '../../src/sermons/forTutor';
import { setSermonSources } from '../../src/sermons';
import type { SermonRow } from '../../src/sermons/types';
import { buildTalkRequest, type TalkRequest, type TalkScope } from '../../src/services/talk';
import { dropSermons } from '../../src/services/talkFit';
import type { Theme } from '../../src/themes';
import { row, sourceOf } from '../support/sermon-sources';
import { forgetTestSermons, registerTestSermons } from '../support/test-sermons';

const rom5 = JSON.parse(readFileSync('public/data/rom/5.json', 'utf8')) as Chapter;
const theme = (topic: string, label: string, source = 'tcr'): Theme => ({ source, sourceName: source, topic, label, verses: 20, text: label });

/** buildTalkRequest with every argument between the solid words and `sermons` left to its default. */
const build = (scope: TalkScope, question: string, sermons: TutorSermons | undefined): TalkRequest =>
  (buildTalkRequest as (...args: unknown[]) => TalkRequest)(scope, question, [], [], ...Array<undefined>(22).fill(undefined), sermons);

describe('sermonsForTutor', () => {
  it('gives id, source, title, preacher and ref for each row, a theme only on a row that came in by one', () => {
    const rows: ListedSermon[] = [row('spurgeon-ccel', '104', "Love's Commendation", ['rom', 5, 8, 8], 'Charles Haddon Spurgeon'), { ...row('henry-sermons', 'grace', 'Grace', ['eph', 2, 8, 9]), theme: 'Grace' }];
    const told = sermonsForTutor(rows, []);
    expect(told.rows).toEqual([
      { id: '104', source: 'spurgeon-ccel', title: "Love's Commendation", preacher: 'Charles Haddon Spurgeon', ref: 'Romans 5:8' },
      { id: 'grace', source: 'henry-sermons', title: 'Grace', ref: 'Ephesians 2:8-9', theme: 'Grace' },
    ]);
  });

  it('marks a row the app plays in its own player with plays: true, and no other (mw-qtu3zvz.84)', () => {
    const video = { ...row('brookfield', 'day', 'The Day of the Lord', ['2pe', 3, 1, 13], 'Phil Morgan'), open: { url: 'https://www.youtube.com/watch?v=abcdefghijk' } };
    const logos = { ...row('brookfield', 'logos', 'In Logos', ['2pe', 3, 1, 13]), opensIn: 'logos' as const, open: { url: 'https://www.youtube.com/watch?v=abcdefghijk' } };
    const told = sermonsForTutor([video, logos, row('spurgeon-ccel', '1', 'A text sermon', ['2pe', 3, 1, 13])], []);
    expect(told.rows.map((r) => r.plays)).toEqual([true, undefined, undefined]);
  });

  it('writes the preaching text as a reader would', () => {
    expect(refText({ book: 'rom', chapter: 5, from: 6, to: 11 })).toBe('Romans 5:6-11');
    expect(refText({ book: 'rom', chapter: 5, from: 12, to: 4, toChapter: 6 })).toBe('Romans 5:12-6:4');
  });

  it(`lists at most ${MAX_TUTOR_SERMONS} rows, the passage's first, a sermon once`, () => {
    const rows = Array.from({ length: MAX_TUTOR_SERMONS + 4 }, (_, i) => row('s', `${i}`, `Sermon ${i}`, ['rom', 5, 1, 2]));
    const told = sermonsForTutor([rows[0], ...rows], []);
    expect(told.rows).toHaveLength(MAX_TUTOR_SERMONS);
    expect(told.rows.map((r) => r.id)).toEqual(Array.from({ length: MAX_TUTOR_SERMONS }, (_, i) => `${i}`));
  });

  it(`lists at most ${MAX_TUTOR_THEMES} themes, each name once`, () => {
    const themes = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((l) => theme(l.toLowerCase(), l));
    const told = sermonsForTutor([], [theme('a2', 'A', 'torrey'), ...themes]);
    expect(told.themes).toHaveLength(MAX_TUTOR_THEMES);
    expect(told.themes[0]).toEqual({ topic: 'tcr:a2'.replace('tcr', 'torrey'), label: 'A' });
    expect(told.themes.map((t) => t.label)).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
  });

  it('names a theme both lists give once, however it is cased or pointed (mw-qtu3zvz.90)', () => {
    const told = sermonsForTutor([], [theme('faith', 'Faith', 'tcr'), theme('f', "FAITH.", 'torrey'), theme('s', "Sinner's Friend", 'tcr'), theme('s2', 'sinners  friend', 'torrey')]);
    expect(told.themes).toEqual([{ topic: 'tcr:faith', label: 'Faith' }, { topic: 'tcr:s', label: "Sinner's Friend" }]);
  });
});

describe('the request', () => {
  beforeEach(() => registerTestSermons());
  afterEach(() => forgetTestSermons());

  it('carries the sermons of the verse he holds, the verse\'s own first', async () => {
    const held = await talkSermonsFor({ book: 'rom', chapter: 5, from: 8 });
    expect(held?.told.rows.map((r) => r.id)).toEqual(['love', 'peace', 'reign', 'adam', 'search']); // the last is the MLJ Trust row (mw-qtu3zvz.280.17)
    const request = build({ title: 'Romans 5:8', chapter: rom5, verse: rom5.verses.find((v) => v.n === 8)! }, 'Is there a sermon on this?', held?.told);
    expect(request.sermons?.rows.map((r) => r.id)).toContain('love');
    expect(dropSermons(request)).not.toHaveProperty('sermons');
    expect(dropSermons(dropSermons(request) as typeof request)).toBeNull();
  });

  it('sends nothing from a screen talk, in About, or when the chapter has none', async () => {
    // a chapter with no sermon is told the MLJ Trust row alone (mw-qtu3zvz.280.17)
    expect((await talkSermonsFor({ book: 'gen', chapter: 1 }))?.told.rows.map((r) => r.id)).toEqual(['search']);
    const told = sermonsForTutor([row('s', 'x', 'X', ['rom', 5, 1, 2])], []);
    const screen = build({ title: 'Settings', chapter: rom5, verse: null, screen: { name: 'Settings', facts: [] } }, 'hi', told);
    expect(screen).not.toHaveProperty('sermons');
  });
});

describe('findSermon: a sermon he names by number or title (mw-qtu3zvz.287)', () => {
  const spurgeon = (id: string, title: string, at: [string, number, number, number]): SermonRow => row('spurgeon-ccel', id, title, at, 'Charles H. Spurgeon');
  const ccel = sourceOf("spurgeon-ccel", "Spurgeon's sermons (CCEL)", {
    gen: [spurgeon('783', 'Sermons From Saintly Deathbeds No. 783', ['gen', 49, 33, 33])],
    rom: [spurgeon('104', "Love's Commendation No. 104", ['rom', 5, 8, 8]), spurgeon('2010', 'Come, Reason Together No. 2010', ['isa', 1, 18, 18])],
  });
  const henry = sourceOf('henry-sermons', "Matthew Henry's sermons", { isa: [row('henry-sermons', 'reasoning', 'The Lord Reasons With His People', ['isa', 1, 18, 18], 'Matthew Henry')] });
  const spurgeonOff = sourceOf('spurgeon-off', "Spurgeon's other sermons", { gen: [row('spurgeon-off', '99', 'A Sermon of the Off Source No. 99', ['gen', 1, 1, 1])] }, 'off');
  beforeEach(() => setSermonSources([ccel, henry, spurgeonOff]));
  afterEach(() => forgetTestSermons());

  const keyOf = (found: { source: string; id: string } | undefined) => found && `${found.source}:${found.id}`;

  it('finds spurgeon-ccel 783 by its number, the source said as the preacher is', async () => {
    expect(keyOf(await findSermon({ source: 'Spurgeon', number: '783' }))).toBe('spurgeon-ccel:783');
    expect(keyOf(await findSermon({ source: 'spurgeon-ccel', number: 'No. 783' }))).toBe('spurgeon-ccel:783');
  });

  it('finds it by the words of its title, in any case, with or without its number', async () => {
    expect(keyOf(await findSermon({ title: 'sermons from saintly deathbeds' }))).toBe('spurgeon-ccel:783');
    expect(keyOf(await findSermon({ source: 'Spurgeon', title: 'Saintly Deathbed' }))).toBe('spurgeon-ccel:783');
    expect(keyOf(await findSermon({ number: '783', title: 'Saintly Deathbeds' }))).toBe('spurgeon-ccel:783');
  });

  it('finds a sermon of a source with no numbers by its title alone', async () => {
    expect(keyOf(await findSermon({ source: 'Matthew Henry', title: 'The Lord Reasons with His People' }))).toBe('henry-sermons:reasoning');
  });

  it('refuses a source that is Off, and a source he did not name that is Off', async () => {
    expect(await findSermon({ source: 'spurgeon-off', number: '99' })).toBeUndefined();
    expect(await findSermon({ title: 'A Sermon of the Off Source' })).toBeUndefined();
  });

  it('finds nothing for a number or title the index lacks, and invents nothing', async () => {
    expect(await findSermon({ source: 'Spurgeon', number: '99999' })).toBeUndefined();
    expect(await findSermon({ title: 'Quantum Entanglement' })).toBeUndefined();
    expect(await findSermon({ source: 'Calvin', number: '783' })).toBeUndefined();
    expect(await findSermon({})).toBeUndefined();
  });

  it('gives none where two sermons fit the title equally well', async () => {
    expect(await findSermon({ title: 'Reason' })).toBeUndefined();
  });

  it('is pickSermon that judges a list: the number is the id or the No. of the title, never part of another number', () => {
    const rows = [row('s', '78', 'Seventy-eight No. 78', ['gen', 1, 1, 1]), row('s', '783', 'Eight No. 783', ['gen', 1, 1, 1])];
    expect(pickSermon(rows, { number: '78' })?.id).toBe('78');
    expect(pickSermon(rows, { number: '7' })).toBeUndefined();
  });

  it('lets the number decide whatever title came with it, the title only choosing between two sermons of one number', async () => {
    // a page's heading ('A dying saint leans on his staff') is not the sermon's title
    expect(keyOf(await findSermon({ source: 'Spurgeon', number: '783', title: 'A dying saint leans on his staff, and worships' }))).toBe('spurgeon-ccel:783');
    const twice = [row('a', '5', 'Faith No. 5', ['gen', 1, 1, 1]), row('b', '5', 'Hope No. 5', ['gen', 1, 1, 1])];
    expect(pickSermon(twice, { number: '5' })).toBeUndefined();
    expect(pickSermon(twice, { number: '5', title: 'Hope' })?.source).toBe('b');
  });
});
