// A sheet left to be opened again (src/ui/sheetBack.ts leaveSheetToReturn, the list of cross-references under a card's 'Open ›') that comes back late takes the entry it had, and pushes none
// (mw-fnvjof.17.481): in a chain (a list, a passage, its list, another passage) the timer that let go of the first return's entry when its sheet had not come fired during the second return,
// before the second list had drawn, and took the second's entry from it; the list then pushed one more, so history.state.sheet was 2 where the list's own entry is 1 and he needed one Back more.
// The screens here are the Reader's shape: one made afresh for each address, a list with a card over it, and a list that draws only when its screen has loaded (`held` keeps it from drawing).
import '@testing-library/react/dont-cleanup-after-each';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { createElement, useEffect, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { leaveSheetsThen, leaveSheetToReturn, useSheetBack } from '../../src/ui/sheetBack';
import { sheetDepth, sheetEntriesGone } from '../support/sheet-history';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** The lists asked to open again (as src/xrefs/trail.ts keeps them), the screens kept from drawing theirs, and the screens to tell. */
const asked = new Set<string>();
const held = new Set<string>();
const watchers = new Set<() => void>();
const tell = (): void => watchers.forEach((w) => w());
/** How long each screen's list may take to come back, as XrefSheet gives XREF_RETURN_MS. */
const patience = new Map<string, number>();
/** Where each screen's card opens: Ezra 3:11's card opens Psalm 106, Psalm 106:1's another passage. */
const NEXT: Record<string, string> = { ezra: 'psalm', psalm: 'next' };

/** The patience of a return whose time this test runs out by hand: a delay no other timer here uses. Its timers are kept, not started, and `timeRunsOut` fires them: so the order is forced
 *  (the patience passes while the screen still holds its list), on any host, with no real-time wait. */
const PATIENCE = 4321;
let kept: (() => void)[] = [];
const timeRunsOut = (): void => kept.splice(0).forEach((fire) => fire());
const realSetTimeout = globalThis.setTimeout;
const hashNow = (): string => window.location.hash.replace('#/', '');

function Router() {
  const [at, setAt] = useState(hashNow);
  useEffect(() => {
    const follow = (): void => setAt(hashNow());
    window.addEventListener('popstate', follow);
    window.addEventListener('pushed-here', follow);
    return () => {
      window.removeEventListener('popstate', follow);
      window.removeEventListener('pushed-here', follow);
    };
  }, []);
  return createElement(Place, { key: at, name: at });
}

function Place({ name }: { name: string }) {
  const [list, setList] = useState(false);
  const [card, setCard] = useState(false);
  useEffect(() => {
    const look = (): void => {
      if (asked.has(name) && !held.has(name)) {
        asked.delete(name);
        setList(true);
      }
    };
    look();
    watchers.add(look);
    return () => void watchers.delete(look);
  }, [name]);
  return createElement(
    'div',
    null,
    createElement('button', { type: 'button', onClick: () => setList(true) }, `List of ${name}`),
    list ? createElement(List, { name, onClose: () => setList(false), card, setCard }) : null,
  );
}

function List({ name, onClose, card, setCard }: { name: string; onClose: () => void; card: boolean; setCard: (open: boolean) => void }) {
  const level = useSheetBack(onClose);
  const open = (): void => {
    leaveSheetToReturn(
      () => {
        asked.add(name);
        tell();
      },
      level(),
      patience.get(name),
    );
    onClose();
    setCard(false);
    window.history.pushState(null, '', `#/${NEXT[name] ?? 'next'}`);
    window.dispatchEvent(new Event('pushed-here'));
  };
  return createElement(
    'div',
    { role: 'dialog', 'aria-label': `List of ${name}` },
    createElement('h2', null, `List of ${name}`),
    createElement('button', { type: 'button', onClick: () => setCard(true) }, 'Card'),
    card ? createElement(Card, { onClose: () => setCard(false), onOpen: open }) : null,
  );
}

function Card({ onClose, onOpen }: { onClose: () => void; onOpen: () => void }) {
  useSheetBack(onClose);
  return createElement(
    'div',
    { role: 'dialog', 'aria-label': 'Card' },
    createElement('h3', null, 'Card'),
    createElement('button', { type: 'button', onClick: onOpen }, 'Open'),
  );
}

/** Opens the list of `name` and its card, then the card's Open, which leaves for the next place. */
async function leavesFrom(name: string): Promise<void> {
  await act(async () => screen.getByRole('button', { name: `List of ${name}` }).click());
  await act(async () => screen.getByRole('button', { name: 'Card' }).click());
  expect(sheetDepth()).toBe(2);
  await act(async () => screen.getByRole('button', { name: 'Open' }).click());
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
}

describe('a list left for a passage, coming back late', () => {
  beforeEach(() => {
    kept = [];
    vi.spyOn(globalThis, 'setTimeout').mockImplementation(((handler: TimerHandler, ms?: number, ...args: unknown[]) => {
      if (ms === PATIENCE && typeof handler === 'function') {
        kept.push(() => handler(...args));
        return 0;
      }
      return realSetTimeout(handler, ms, ...args);
    }) as unknown as typeof setTimeout);
    asked.clear();
    held.clear();
    patience.clear();
    window.history.replaceState(null, '', '#/ezra');
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    cleanup();
    await sheetEntriesGone();
  });

  it('in a chain, takes its own entry back after the first return has had its time: no entry pushed over it', async () => {
    // the first return (Psalm 106's list) has a short time; the second (Ezra's) the list's ten seconds
    patience.set('psalm', PATIENCE);
    patience.set('ezra', 10_000);
    render(createElement(Router));
    await leavesFrom('ezra');
    expect(hashNow()).toBe('psalm');
    await leavesFrom('psalm');
    expect(hashNow()).toBe('next');

    // Back to Psalm 106: its list comes back on its own entry (the first return, whose timer now runs)
    await act(async () => window.history.back());
    await waitFor(() => expect(screen.getByRole('dialog', { name: 'List of psalm' })).toBeInTheDocument());
    expect(sheetDepth()).toBe(1);

    // the chip back to Ezra: the list closes, its entry goes, and then Back to Ezra's card entry, which steps down to the list's; Ezra's screen loads slowly
    held.add('ezra');
    await act(async () => leaveSheetsThen(() => window.history.go(-1)));
    await waitFor(() => {
      expect(hashNow()).toBe('ezra');
      expect(asked.has('ezra')).toBe(true);
    });
    expect(sheetDepth()).toBe(1);
    // the first return's time runs out now, well inside Ezra's own (ten seconds)
    await act(async () => timeRunsOut());
    held.delete('ezra');
    await act(async () => tell());
    await waitFor(() => expect(screen.getByRole('dialog', { name: 'List of ezra' })).toBeInTheDocument());
    // the list's own entry: no entry of its own pushed over the one it had
    expect(sheetDepth()).toBe(1);
  });

  it('a list that comes after its own time, while he is still on its entry, takes that entry and pushes none', async () => {
    patience.set('ezra', PATIENCE);
    render(createElement(Router));
    await leavesFrom('ezra');
    expect(hashNow()).toBe('psalm');
    held.add('ezra');
    await act(async () => window.history.back());
    await waitFor(() => {
      expect(hashNow()).toBe('ezra');
      expect(asked.has('ezra')).toBe(true);
    });
    expect(sheetDepth()).toBe(1);
    // its own time runs out while he is still on its entry
    await act(async () => timeRunsOut());
    held.delete('ezra');
    await act(async () => tell());
    await waitFor(() => expect(screen.getByRole('dialog', { name: 'List of ezra' })).toBeInTheDocument());
    expect(sheetDepth()).toBe(1);
  });
});
