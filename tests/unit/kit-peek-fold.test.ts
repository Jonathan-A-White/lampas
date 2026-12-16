// foldByRank (src/kit/peek/fold.ts, mw-fnvjof.17.427): which items of a long list show first. The `limit` with the highest rank show, kept in the list's own
// order; a tie is broken by the list's order; a list at or under the limit folds nothing. Held over rows of a table, as the folder's README shows it, not verses.
import { describe, expect, it } from 'vitest';
import { foldByRank } from '../../src/kit/peek/fold';

interface Row {
  name: string;
  sales: number;
}

const rows: Row[] = [
  { name: 'Ash', sales: 3 },
  { name: 'Birch', sales: 9 },
  { name: 'Cedar', sales: 1 },
  { name: 'Elm', sales: 9 },
  { name: 'Fir', sales: 5 },
  { name: 'Oak', sales: 7 },
];
const names = (list: readonly Row[]): string[] => list.map((r) => r.name);

describe('foldByRank over rows of a table', () => {
  it('shows the limit with the highest rank, in the list’s own order, and folds the rest in that order', () => {
    const { shown, folded } = foldByRank(rows, (r) => r.sales, 3);
    expect(names(shown)).toEqual(['Birch', 'Elm', 'Oak']);
    expect(names(folded)).toEqual(['Ash', 'Cedar', 'Fir']);
  });

  it('breaks a tie by the list’s order: the earlier row shows', () => {
    const { shown, folded } = foldByRank(rows, (r) => r.sales, 1);
    expect(names(shown)).toEqual(['Birch']);
    expect(names(folded)).toEqual(['Ash', 'Cedar', 'Elm', 'Fir', 'Oak']);
    const even = [{ name: 'a', sales: 1 }, { name: 'b', sales: 1 }, { name: 'c', sales: 1 }];
    expect(names(foldByRank(even, (r) => r.sales, 2).shown)).toEqual(['a', 'b']);
  });

  it('folds nothing at or under the limit', () => {
    expect(foldByRank(rows, (r) => r.sales, 6)).toEqual({ shown: rows, folded: [] });
    expect(foldByRank(rows, (r) => r.sales, 10)).toEqual({ shown: rows, folded: [] });
    expect(foldByRank([], (r: Row) => r.sales, 3)).toEqual({ shown: [], folded: [] });
  });

  it('ranks an item with no rank (-Infinity) below every ranked one, and leaves the list itself alone', () => {
    const list = [{ name: 'x', sales: Number.NEGATIVE_INFINITY }, { name: 'y', sales: -2 }, { name: 'z', sales: 0 }];
    const before = JSON.stringify(list);
    expect(names(foldByRank(list, (r) => r.sales, 2).shown)).toEqual(['y', 'z']);
    expect(JSON.stringify(list)).toBe(before);
  });
});
