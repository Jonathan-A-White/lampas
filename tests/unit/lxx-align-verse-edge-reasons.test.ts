// tests/unit/lxx-align-verse-edge-reasons.test.ts — no book's sidecar settles an English word as rendering the Greek of a neighbouring verse (bug mw-u2w5klk.904: 2 Samuel named 5 such leftovers and Ecclesiastes 11).
// English that stands at the wrong side of a verse edge is moved by a LXX2012_SPLITS row and its runs chosen again; a reason like these only records the fault. It reads the committed JSON alone, so it runs in every gate, with or without the pinned sources.
import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readExpect } from '../../scripts/lxx/align-expect';
import { ALIGN_CHOICES_DIR } from '../../scripts/lxx/align-choose';

const EDGE = /other-verse|previous-verse|next-verse|verse-before|verse-after/;
const books = readdirSync(ALIGN_CHOICES_DIR)
  .filter((name) => name.endsWith('.expect.json'))
  .map((name) => name.slice(0, -'.expect.json'.length));

describe('the verse-edge reasons of the alignment sidecars', () => {
  it('finds the sidecars', () => {
    expect(books).toEqual(expect.arrayContaining(['2sa', 'ecc']));
  });

  it.each(books)('%s names no verse-edge reason, in its reasons or on a leftover', (book) => {
    const sidecar = readExpect(book)!;
    expect(Object.keys(sidecar.reasons).filter((k) => EDGE.test(k))).toEqual([]);
    const edge = Object.entries(sidecar.chapters).flatMap(([n, c]) =>
      (c.leftovers ?? []).filter(([, why]) => EDGE.test(why.split(/[\s:]/)[0])).map(([key, why]) => `${n}/${key} ${why}`),
    );
    expect(edge).toEqual([]);
  });
});
