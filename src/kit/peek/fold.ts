// src/kit/peek/fold.ts — which items of a long list show first (docs/design/cross-references.md 'Lego pieces'). Generic: it knows nothing of verses, and
// imports nothing (tests/unit/kit-peek-self-contained.test.ts). README.md beside it shows it over rows of a table.

/**
 * Splits `items` into the `limit` with the highest `rank` (`shown`) and the rest (`folded`), each kept in the list's own order. A tie is broken by the
 * list's order (the earlier item shows); a list at or under the limit folds nothing. `items` is not changed.
 */
export function foldByRank<T>(items: readonly T[], rank: (item: T) => number, limit: number): { shown: T[]; folded: T[] } {
  if (items.length <= limit) return { shown: [...items], folded: [] };
  const ranks = items.map(rank);
  const best = items
    .map((_, i) => i)
    .sort((a, b) => (ranks[b] === ranks[a] ? a - b : ranks[b] > ranks[a] ? 1 : -1))
    .slice(0, Math.max(0, limit));
  const keep = new Set(best);
  const shown: T[] = [];
  const folded: T[] = [];
  items.forEach((item, i) => (keep.has(i) ? shown : folded).push(item));
  return { shown, folded };
}
