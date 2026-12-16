# peek

A list of groups to glance through: which items of a long group show first, and (in later stories) the list itself and the way back from a place it
opened. Nothing here knows what a verse is: Lampas's cross-references use it (docs/design/cross-references.md 'Lego pieces'), and so could any app with a
long list. No file here imports from outside this folder, React apart (tests/unit/kit-peek-self-contained.test.ts); a later story lifts it to pwa-kit.

## foldByRank

```ts
import { foldByRank } from './fold';

const rows = [
  { name: 'Ash', sales: 3 },
  { name: 'Birch', sales: 9 },
  { name: 'Cedar', sales: 1 },
  { name: 'Elm', sales: 9 },
  { name: 'Fir', sales: 5 },
  { name: 'Oak', sales: 7 },
];

const { shown, folded } = foldByRank(rows, (row) => row.sales, 3);
// shown:  Birch, Elm, Oak    (the three best sellers, in the table's own order)
// folded: Ash, Cedar, Fir    (behind a '+ 3 more')
```

- **The order is the list's**, never the rank's: the rank only chooses which rows stand before the fold.
- **A tie** goes to the row that comes first.
- **At or under the limit** nothing is folded.
- An item with no rank can be given `-Infinity`: it shows only when the limit reaches it.

The list is not changed. Tests: `tests/unit/kit-peek-fold.test.ts`.

## Still to come

`PeekList` (groups, one open at a time, each a wrap of items with a fold), `createTrail` and `TrailChip` (the places left behind, and the chip that goes
back to the nearest), as the design's table names them.
