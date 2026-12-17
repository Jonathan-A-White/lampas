# peek

A list of groups to glance through: which items of a long group show first, the list itself, and the way back from a place it opened. Nothing here knows what a verse is: Lampas's cross-references use it (docs/design/cross-references.md 'Lego pieces'), and so could any app with a
long list. No file here imports from outside this folder, React apart (tests/unit/kit-peek-self-contained.test.ts); a later story lifts it to pwa-kit.

<!-- toc -->

- [foldByRank](#foldbyrank)
- [PeekList](#peeklist)
- [createTrail](#createtrail)
- [TrailChip](#trailchip)

<!-- /toc -->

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

```tsx
import { PeekList, type PeekGroup } from './PeekList';

const trees: PeekGroup<Row>[] = [
  { key: 'big', label: 'Big sellers', items: shown, folded },        // foldByRank's two halves
  { key: 'rest', label: 'The rest', items: others },
];

const [open, setOpen] = useState<string | null>('big');
<PeekList
  groups={trees}
  open={open}
  onOpen={setOpen}
  keyOf={(row) => row.name}
  renderItem={(row) => <button type="button">{row.name}</button>}
  moreLabel={(n) => `+ ${n} more`}
/>;
```

- **One group is open at a time**, the one `open` names; a tap on the header of another calls `onOpen` with its key and the app moves `open`. The headers say it (`aria-expanded`); a tap on the open one changes nothing.
- **The open group** is its items in a wrap (`renderItem` draws each). A group with `folded` items ends with a button reading `moreLabel(n)`; a tap shows the rest in place, after the items, or in the order `whole` gives.
- **A header** is the group's `label`, or what `renderHeader(group, open)` draws (its count, a shortened phrase when closed and the whole of it when open).
- **The arrow keys** (Up, Down, Home, End) move between the headers, wrapping round.

Tests: `tests/unit/kit-peek-list.test.tsx`.

## createTrail

```ts
import { createTrail } from './trail';

// each history entry the app pushes is numbered, one more than the entry it was pushed from
const trail = createTrail<string>();
trail.leave('Row 4 of Trees', 3);  // left the table at entry 3 for a row's page, at entry 4
trail.leave('Row 9 of Birds', 5);  // and from there another table's row, at entry 6

trail.nearest(6);   // { place: 'Row 9 of Birds', steps: 1 }
trail.arrive(5);    // Back to entry 5: Row 9 of Birds is no longer behind him
trail.nearest(5);   // { place: 'Row 4 of Trees', steps: 2 }
trail.arrive(3);
trail.nearest(3);   // null: he is home
```

- **A place left at `now` or above** is never named: it is not behind him.
- **Steps** are `now - at`: `history.go(-steps)` lands on the very entry the place was left from.
- **Pure**: no history, no storage. A reload forgets it (Back itself still works).

Tests: `tests/unit/kit-peek-trail.test.ts`.

## TrailChip

```tsx
import { TrailChip } from './react';

<TrailChip trail={trail} now={entryNumber} label={(row) => row} />;
// '‹ Row 9 of Birds', named 'Back to Row 9 of Birds'; a tap is history.go(-1)
```

- **Drawn while a place is behind**, naming the nearest; nothing at all when none is.
- **A tap never pushes**: it is `history.go(-steps)`, so the chip and the phone's Back cannot disagree. An app that must close something first passes `onGo(steps, place)` and goes itself.

Tests: `tests/unit/kit-peek-trail.test.ts`.
