# peek

A list of groups to glance through: which items of a long group show first, the list itself, and (in a later story) the way back from a place it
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

## PeekList

The list: groups one under another, one open at a time. The open one draws its items as a wrap, the others are one line each (the mark, the label cut short,
how many). Which group is open is the app's state; what an item looks like, and what a tap on it opens, is the app's too.

```tsx
import { useState } from 'react';
import { foldByRank } from './fold';
import { PeekList } from './PeekList';

function Stock() {
  const [open, setOpen] = useState<string | null>('trees');
  const groups = [
    { key: 'trees', mark: 'a', label: 'Trees', items: rows, folded: foldByRank(rows, (row) => row.sales, 3).folded },
    { key: 'sheds', mark: 'b', label: 'Sheds and frames', items: otherRows },
  ];
  return <PeekList groups={groups} open={open} onOpen={setOpen} keyOf={(row) => row.name} renderItem={(row) => <a href={`#${row.name}`}>{row.name}</a>} />;
}
```

- **`items` is every row of the group, in order; `folded` the ones held back.** They are matched by `keyOf`, and once the fold is opened they stand in their
  own places, not at the end.
- **The fold** is the last thing in the open group, a button reading `moreLabel(n)` (`+ 3 more` when the app gives no words). It stays open while the list is
  mounted.
- **One open.** A tap on a closed group's header calls `onOpen(key)`; a tap on the open one does nothing. Headers carry `aria-expanded`.
- **Keys.** Up and Down move the focus between the headers (round both ends), Home and End to the first and last. Moving is not opening.
- **Look.** Tailwind classes over the tokens `fg`, `muted`, `accent` and `line`; headers and the fold are 44 px tall. `[data-peek-header]`, `[data-peek-mark]`,
  `[data-peek-label]`, `[data-peek-count]`, `[data-peek-items]` and `[data-peek-more]` name the parts.

Tests: `tests/unit/kit-peek-list.test.tsx`.

## Still to come

`createTrail` and `TrailChip` (the places left behind, and the chip that goes back to the nearest), as the design's table names them.
