// src/kit/peek/PeekList.tsx — groups to glance through, one open at a time, each a wrap of items with a fold (docs/design/cross-references.md 'Lego pieces', mw-fnvjof.17.430). Generic: it knows nothing of
// verses, and imports nothing but React (tests/unit/kit-peek-self-contained.test.ts). The app draws an item (`renderItem`), says which group is open (`open`, `onOpen`: it keeps that, so it can move its
// own marks with it) and, if it likes, draws a group's header (`renderHeader`, told whether the group is open). README.md beside it shows it over rows of a table.
//
// Each group is a header button (aria-expanded, 44 px tall at least) and, while it is the open one, a panel under it: its items in a wrap, and for a group with folded items (foldByRank's `folded`) a last
// button reading `moreLabel(n)` that shows the rest in place. The arrow keys move between the headers (Up and Down, wrapping round; Home and End go to the first and last).
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

export interface PeekGroup<T> {
  /** the group's name, unique in the list: what `open` and `onOpen` speak of */
  key: string;
  /** the group's header where the app draws none of its own */
  label: string;
  /** the items that show first */
  items: readonly T[];
  /** the items behind the fold (foldByRank's `folded`), shown in place by the button `moreLabel(n)` ends the group with */
  folded?: readonly T[];
  /** every item of the group in the list's own order: once the fold is opened these are drawn in place of `items` then `folded`, so a fold that was chosen by rank does not scramble the order */
  whole?: readonly T[];
}

const HEADER = 'flex min-h-11 w-full items-center gap-2 rounded-lg px-1 py-1 text-left active:bg-line';
const MORE = 'inline-flex min-h-11 items-center rounded-lg border border-line px-3 text-base font-medium text-accent active:bg-line';

export function PeekList<T>({ groups, open, onOpen, keyOf, renderItem, renderHeader, moreLabel = (n) => `+ ${n} more` }: {
  groups: readonly PeekGroup<T>[];
  /** the key of the group that is open; null when none is */
  open: string | null;
  /** a tap on the header of a group that is not open */
  onOpen: (key: string) => void;
  keyOf: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  /** a group's header: what the button holds; told whether the group is open. Absent: the group's `label` */
  renderHeader?: (group: PeekGroup<T>, open: boolean) => ReactNode;
  /** the fold's button: `n` items are behind it */
  moreLabel?: (n: number) => string;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const [unfolded, setUnfolded] = useState<ReadonlySet<string>>(() => new Set());

  const keys = (e: KeyboardEvent<HTMLButtonElement>): void => {
    const headers = Array.from(root.current?.querySelectorAll<HTMLButtonElement>('[data-peek-header]') ?? []);
    const at = headers.indexOf(e.currentTarget);
    const go = (to: number): void => {
      e.preventDefault();
      headers[(to + headers.length) % headers.length]?.focus();
    };
    if (e.key === 'ArrowDown') go(at + 1);
    else if (e.key === 'ArrowUp') go(at - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(headers.length - 1);
  };

  return (
    <div ref={root} data-peek-list="">
      {groups.map((group, g) => {
        const isOpen = group.key === open;
        const hidden = group.folded?.length ?? 0;
        const shows = isOpen && unfolded.has(group.key) ? group.whole ?? [...group.items, ...(group.folded ?? [])] : group.items;
        const fold = isOpen && hidden > 0 && !unfolded.has(group.key);
        const panel = `${id}-${g}`;
        return (
          <section key={group.key} data-peek-group={group.key} data-open={isOpen ? '' : undefined}>
            <button
              type="button"
              data-peek-header=""
              aria-expanded={isOpen}
              aria-controls={isOpen ? panel : undefined}
              onClick={() => {
                if (!isOpen) onOpen(group.key);
              }}
              onKeyDown={keys}
              className={HEADER}
            >
              {renderHeader ? renderHeader(group, isOpen) : group.label}
            </button>
            {isOpen ? (
              <div id={panel} data-peek-panel="" className="pb-2 ps-1">
                <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                  {shows.map((item) => (
                    <li key={keyOf(item)} className="min-w-0">
                      {renderItem(item)}
                    </li>
                  ))}
                  {fold ? (
                    <li>
                      <button type="button" data-peek-more="" onClick={() => setUnfolded((was) => new Set(was).add(group.key))} className={MORE}>
                        {moreLabel(hidden)}
                      </button>
                    </li>
                  ) : null}
                </ul>
              </div>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
