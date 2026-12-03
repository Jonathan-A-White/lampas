import { describe, expect, it } from 'vitest';
import type { Verse } from '../../src/data/chapter';
import { loadPericope, passageAt, passageVerse, passagesOf, pericopeAt, unitId, unitName, unitReference, type Pericope } from '../../src/data/passage';
import { readerHash, readerOf } from '../support/routes';
import { passageUrl } from '../../src/nav/links';

const verse = (n: number, h?: string): Verse => ({
  n,
  ...(h ? { h } : {}),
  g: [{ t: `g${n}`, tr: '', s: 'G1', l: 'l', p: '' }],
  e: [{ t: `e${n}`, g: [0] }],
});

const CHAPTER = [verse(1, 'One'), verse(2), verse(3), verse(4, 'Two'), verse(5)];

describe('the passages of a chapter', () => {
  it('starts one at each verse with a heading and runs to the verse before the next', () => {
    expect(passagesOf(CHAPTER).map((p) => [p.heading, p.first, p.last])).toEqual([
      ['One', 1, 3],
      ['Two', 4, 5],
    ]);
  });

  it('leaves the verses before the first heading in no passage', () => {
    const verses = [verse(1), verse(2, 'Late'), verse(3)];
    expect(passagesOf(verses).map((p) => [p.first, p.last])).toEqual([[2, 3]]);
  });

  it('finds the passage that starts at a verse, and none for a verse that starts none', () => {
    expect(passageAt(CHAPTER, 4)?.heading).toBe('Two');
    expect(passageAt(CHAPTER, 2)).toBeUndefined();
  });

  it('is one Verse with the first verse as n, the last as to, and every word in order', () => {
    const one = passageVerse(passagesOf(CHAPTER)[0]);
    expect(one).toMatchObject({ n: 1, to: 3, h: 'One' });
    expect(one.g.map((w) => w.t)).toEqual(['g1', 'g2', 'g3']);
    expect(one.e.map((c) => c.t)).toEqual(['e1', 'e2', 'e3']);
  });

  it('names a verse and a passage the way the view says them', () => {
    const passage = passageVerse(passagesOf(CHAPTER)[0]);
    expect([unitId(CHAPTER[1]), unitName(CHAPTER[1]), unitReference('Romans 8', CHAPTER[1])]).toEqual(['2', 'verse 2', 'Romans 8:2']);
    expect([unitId(passage), unitName(passage), unitReference('Romans 8', passage)]).toEqual(['1-3', 'verses 1-3', 'Romans 8:1-3']);
  });
});

describe('the passage in the address and in a link', () => {
  it('carries the first verse of the passage as p', () => {
    expect(readerOf('#/?c=8&view=english&weave=off&p=12')).toEqual({ chapter: 8, view: 'english', weave: 'off', passage: 12 });
    expect(readerHash({ chapter: 8, view: 'english', weave: 'off', passage: 12 })).toBe('#/?c=8&view=english&weave=off&p=12');
    expect(readerOf('#/?c=8&p=0').passage).toBeUndefined();
  });

  it('writes the passage link as a verse range', () => {
    expect(passageUrl('rom', 8, 1, 11)).toMatch(/\/#\/\?ref=Rom\.8\.1-11$/);
  });
});

// mw-fnvjof.17.383: a pericope runs from its heading to the verse before the next heading in the book, across chapter ends (Isaiah 3:16-4:1).
describe('the pericope across chapter ends', () => {
  // Isaiah 3 and 4 as the data has them since mw-fnvjof.17.382: 3:1 and 3:16 have headings, 4:1 has none, 4:2 has one
  const isaiah3 = Array.from({ length: 26 }, (_, i) => verse(i + 1, i === 0 ? 'Judgment' : i === 15 ? 'A Warning' : undefined));
  const isaiah4 = Array.from({ length: 6 }, (_, i) => verse(i + 1, i === 1 ? 'A Remnant' : undefined));
  const chapters = new Map<number, Verse[]>([
    [3, isaiah3],
    [4, isaiah4],
  ]);
  // a book of chapters 3 and 4 only: the chapter after the book's last is null (no such chapter), one not given is undefined (not loaded)
  const get = (n: number): Verse[] | null | undefined => chapters.get(n) ?? (n < 3 || n > 4 ? null : undefined);
  const place = (p: { from: { chapter: number; verse: number }; to: { chapter: number; verse: number } }) => [p.from.chapter, p.from.verse, p.to.chapter, p.to.verse];

  it('runs Isaiah 3:16 on into 4:1', () => {
    const found = pericopeAt(get, 3, 16);
    expect(found && 'need' in found).toBe(false);
    expect(place(found as Pericope)).toEqual([3, 16, 4, 1]);
    expect((found as Pericope).heading).toBe('A Warning');
    expect((found as Pericope).parts.map((p) => [p.chapter, p.verses.length])).toEqual([
      [3, 11],
      [4, 1],
    ]);
  });

  it('gives the same pericope for any verse of it, 3:20 and 4:1 too', () => {
    expect(place(pericopeAt(get, 3, 20) as Pericope)).toEqual([3, 16, 4, 1]);
    expect(place(pericopeAt(get, 4, 1) as Pericope)).toEqual([3, 16, 4, 1]);
  });

  it('runs Isaiah 4:2 to the chapter and the book end', () => {
    expect(place(pericopeAt(get, 4, 2) as Pericope)).toEqual([4, 2, 4, 6]);
    expect(place(pericopeAt(get, 4, 6) as Pericope)).toEqual([4, 2, 4, 6]);
  });

  it('leaves a pericope that starts at a chapter and ends before the next heading as it was', () => {
    expect(place(pericopeAt(get, 3, 5) as Pericope)).toEqual([3, 1, 3, 15]);
    expect((pericopeAt(get, 3, 5) as Pericope).parts).toHaveLength(1);
  });

  it('ends the book last pericope at the book end', () => {
    const found = pericopeAt((n) => (n === 1 ? [verse(1, 'Only'), verse(2), verse(3)] : null), 1, 2) as Pericope;
    expect(place(found)).toEqual([1, 1, 1, 3]);
  });

  it('gives no pericope to the verses before the book first heading', () => {
    expect(pericopeAt((n) => (n === 1 ? [verse(1), verse(2, 'Late')] : null), 1, 1)).toBeUndefined();
  });

  it('goes back and on through a chapter that has no heading at all', () => {
    const book = new Map<number, Verse[]>([
      [1, [verse(1, 'Long'), verse(2)]],
      [2, [verse(1), verse(2)]],
      [3, [verse(1), verse(2, 'Next')]],
    ]);
    const lookup = (n: number) => book.get(n) ?? null;
    expect(place(pericopeAt(lookup, 2, 2) as Pericope)).toEqual([1, 1, 3, 1]);
    expect(place(pericopeAt(lookup, 1, 1) as Pericope)).toEqual([1, 1, 3, 1]);
  });

  it('says which chapter it needs when one is not loaded yet', () => {
    expect(pericopeAt((n) => (n === 3 ? isaiah3 : undefined), 3, 16)).toEqual({ need: 4 });
    expect(pericopeAt((n) => (n === 4 ? isaiah4 : undefined), 4, 1)).toEqual({ need: 3 });
  });

  it('is undefined for a verse the chapter lacks', () => {
    expect(pericopeAt(get, 3, 99)).toBeUndefined();
  });

  it('loads the chapters it needs, and only those', async () => {
    const asked: number[] = [];
    const load = async (n: number) => {
      asked.push(n);
      const verses = chapters.get(n);
      if (!verses) throw new Error('no such chapter');
      return { verses };
    };
    const found = await loadPericope(load, 3, 16);
    expect(found && place(found.pericope)).toEqual([3, 16, 4, 1]);
    expect([...found!.chapters.keys()]).toEqual([3, 4]);
    expect(asked.sort()).toEqual([3, 4]);
    asked.length = 0;
    expect(place((await loadPericope(load, 3, 5))!.pericope)).toEqual([3, 1, 3, 15]);
    expect(asked).toEqual([3]);
  });

  it('treats a chapter that cannot be had as the book end', async () => {
    const load = async (n: number) => {
      if (n !== 4) throw new Error('offline');
      return { verses: isaiah4 };
    };
    expect(place((await loadPericope(load, 4, 3))!.pericope)).toEqual([4, 2, 4, 6]);
  });
});
