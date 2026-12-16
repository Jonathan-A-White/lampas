// src/kit/peek/PeekList.tsx — groups to glance through, one open at a time, each a wrap of items with a fold (docs/design/cross-references.md 'Lego pieces', mw-fnvjof.17.430). Generic: it knows nothing
// of verses and imports only React (tests/unit/kit-peek-self-contained.test.ts); the app draws an item and what a tap on it opens. README.md beside it shows it over rows of a table.
import { Fragment, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

export interface PeekGroup<T> {
  key: string;
  /** a short name before the label ('b'); absent, none */
  mark?: string;
  /** the group's name: in full while it is open, cut short on one line while it is closed */
  label: string;
  /** every item of the group, in the list's order */
  items: readonly T[];
  /** those of `items` held back until the fold is opened (matched by `keyOf`); they are shown in their own places */
  folded?: readonly T[];
}

const HEADER = 'flex min-h-11 w-full items-baseline gap-2 rounded-lg py-2 text-left text-lg text-fg active:bg-line';
const MORE = 'inline-flex min-h-11 items-center rounded-full px-3 text-base font-medium text-accent underline active:bg-line';

/** Where an arrow key, Home or End takes the focus from header `from` of `count`; null for any other key. */
function stepTo(key: string, from: number, count: number): number | null {
  if (key === 'ArrowDown') return (from + 1) % count;
  if (key === 'ArrowUp') return (from - 1 + count) % count;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  return null;
}

export function PeekList<T>({ groups, open, onOpen, keyOf, renderItem, moreLabel = (n) => `+ ${n} more` }: {
  groups: readonly PeekGroup<T>[];
  /** the key of the group that is open; null, none */
  open: string | null;
  /** a closed group was tapped */
  onOpen: (key: string) => void;
  keyOf: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  /** what the fold's button reads, for the `n` items behind it */
  moreLabel?: (n: number) => string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const id = useId();
  const [unfolded, setUnfolded] = useState<ReadonlySet<string>>(() => new Set());
  const onKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    const headers = Array.from(root.current?.querySelectorAll<HTMLElement>('[data-peek-header]') ?? []);
    const to = stepTo(event.key, headers.indexOf(event.currentTarget), headers.length);
    if (to === null) return;
    event.preventDefault();
    headers[to]?.focus();
  };
  return (
    <div ref={root} data-peek-list>
      {groups.map((group, i) => {
        const isOpen = group.key === open;
        const held = new Set(unfolded.has(group.key) ? [] : (group.folded ?? []).map(keyOf));
        const shown = group.items.filter((item) => !held.has(keyOf(item)));
        const behind = group.items.length - shown.length;
        return (
          <div key={group.key} data-peek-group={group.key}>
            <button type="button" data-peek-header aria-expanded={isOpen} aria-controls={isOpen ? `${id}-${i}` : undefined} onClick={() => (isOpen ? undefined : onOpen(group.key))} onKeyDown={onKey} className={HEADER}>
              {group.mark !== undefined ? (
                <span data-peek-mark className="shrink-0 font-semibold text-accent">
                  {group.mark}
                </span>
              ) : null}{' '}
              <span data-peek-label className={`min-w-0 flex-1 ${isOpen ? 'break-words' : 'truncate'}`}>
                {group.label}
              </span>
              {isOpen ? null : (
                <>
                  {' '}
                  <span data-peek-count className="shrink-0 text-base text-muted">
                    {group.items.length}
                  </span>
                </>
              )}
            </button>
            {isOpen ? (
              <div id={`${id}-${i}`} data-peek-items className="flex flex-wrap items-center gap-2 pb-3">
                {shown.map((item) => (
                  <Fragment key={keyOf(item)}>{renderItem(item)}</Fragment>
                ))}
                {behind > 0 ? (
                  <button type="button" data-peek-more onClick={() => setUnfolded((was) => new Set(was).add(group.key))} className={MORE}>
                    {moreLabel(behind)}
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
