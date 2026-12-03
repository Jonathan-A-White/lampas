// tests/unit/idea-places-pericope-across.test.ts — a goal's examples are looked for in its pericope, and the pericope runs across a chapter end (mw-fnvjof.17.383): the goal Isaiah 3:20 (or 4:1)
// is under the heading at 3:16, whose pericope goes on through 4:1, so that is the place after the goal itself, labelled 'Isaiah 3:16-4:1' and made of both chapters' parts. A pericope within
// one chapter is as before.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Chapter } from '../../src/data/chapter';
import { placesOf, type Place } from '../../src/data/grammar/ideaSheet';

const chapterOf = (book: string, n: number) => JSON.parse(readFileSync(`public/data/${book}/${n}.json`, 'utf8')) as Chapter;
const load = async (book: string, n: number): Promise<Chapter> => chapterOf(book, n);

async function placesFor(chapter: Chapter, verse: number): Promise<Place[]> {
  const found: Place[] = [];
  for await (const place of placesOf({ title: `${chapter.book} ${chapter.chapter}:${verse}`, chapters: [chapter], verse }, load)) found.push(place);
  return found;
}

describe('the places a goal looks in', () => {
  it('Isaiah 3:20: the goal, then its pericope 3:16-4:1 of two chapters’ parts, then the chapter, then the book', async () => {
    const places = await placesFor(chapterOf('isa', 3), 20);
    expect(places.map((p) => p.title)).toEqual(['Isaiah 3:20', 'Isaiah 3:16-4:1', 'Isaiah 3']);
    const pericope = places[1];
    expect(pericope.chapters.map((c) => [c.chapter, c.verses[0].n, c.verses[c.verses.length - 1].n])).toEqual([
      [3, 16, 26],
      [4, 1, 1],
    ]);
  });

  it('Isaiah 4:1, which has no heading of its own, is in the same pericope; a word of it keeps its own chapter', async () => {
    const places = await placesFor(chapterOf('isa', 4), 1);
    expect(places.map((p) => p.title)).toEqual(['Isaiah 4:1', 'Isaiah 3:16-4:1', 'Isaiah 4']);
    expect(places[1].chapters.map((c) => c.chapter)).toEqual([3, 4]);
    // the example of a word of 4:1 is read with chapter 4, one of 3:20 with chapter 3 (the word sheet reads the whole chapter it is in)
    expect(places[1].whole).toEqual([expect.objectContaining({ chapter: 3 }), expect.objectContaining({ chapter: 4 })]);
  });

  it('Isaiah 4:3 is in 4:2-6 as before', async () => {
    const places = await placesFor(chapterOf('isa', 4), 3);
    expect(places.map((p) => p.title)).toEqual(['Isaiah 4:3', 'Isaiah 4:2-6', 'Isaiah 4']);
  });

  it('a pericope inside one chapter is as it was (Romans 8:13 in 8:12-17)', async () => {
    const places = await placesFor(chapterOf('rom', 8), 13);
    expect(places.map((p) => p.title)).toEqual(['Romans 8:13', 'Romans 8:12-17', 'Romans 8']);
  });
});
