// tests/support/lxx-joined-pair.ts — a Septuagint chapter with one pair of verses joined, as `lxx:ship` writes it where Brenton holds the second verse inside the first:
// Psalm 149:8-9 was such a pair until LXX2012_SPLITS stood 149:9's words at their own verse (mw-u2w5klk.349.477), and other joined pairs still are.
import type { Chapter } from '../../src/data/chapter';

/** The chapter with verse `n` holding its own English and verse n+1's, and verse n+1 none. */
export function withJoinedPair(chapter: Chapter, n: number): Chapter {
  const next = chapter.verses.find((v) => v.n === n + 1)!;
  return {
    ...chapter,
    verses: chapter.verses.map((v) => (v.n === n ? { ...v, e: [{ t: `${v.e[0].t} ${next.e[0].t}`, g: v.e[0].g }] } : v.n === n + 1 ? { ...v, e: [] } : v)),
  };
}
