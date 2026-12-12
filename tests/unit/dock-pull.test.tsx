// A pull up on the chapter line raises the dock (mw-fnvjof.17.417, docs/reach-timeline-split.md Story 3): the measure it takes (the app's one swipe, src/ui/swipeAway.ts), where it may start,
// and the one hint that tells him of it the first time he closes the dock (src/tips/hints.ts). The drag itself is tests/e2e/dock-door-pull.spec.ts.
import '@testing-library/react/dont-cleanup-after-each';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { helpPageById } from '../../src/help';
import { DockPullHint } from '../../src/reader/split/DockPullHint';
import { dockPulled, PULL_EDGE_PX } from '../../src/reader/split/useDockPull';
import { DOCK_CLOSED, HINTS, hints, LISTED_HINTS } from '../../src/tips/hints';
import { isSwipeUp, SWIPE_MAX_MS, SWIPE_MIN_PX } from '../../src/ui/swipeAway';
import { ASYNC_WAIT_MS } from '../support/timeouts';

const timeout = ASYNC_WAIT_MS;

beforeEach(() => window.localStorage.removeItem('lampas.tipsDismissed'));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('the measure of a swipe up (the one the chapter swipe and the swipe away share)', () => {
  it('is 60 px or more up, more up than across, within 600 ms', () => {
    expect(isSwipeUp(0, -SWIPE_MIN_PX, SWIPE_MAX_MS)).toBe(true);
    expect(isSwipeUp(20, -80, 200)).toBe(true);
    expect(isSwipeUp(0, -30, 200)).toBe(false);
    expect(isSwipeUp(0, -80, SWIPE_MAX_MS + 1)).toBe(false);
    expect(isSwipeUp(100, -70, 200)).toBe(false);
    expect(isSwipeUp(0, 80, 200)).toBe(false);
  });
});

describe('the pull on the foot row', () => {
  const press = { x: 195, y: 830, at: 1000 };
  it('lifts the dock after a long enough, quick, upward move', () => {
    expect(dockPulled(press, { x: 195, y: 750, at: 1200 }, 390)).toBe(true);
  });
  it('does nothing for a short pull, a slow one, a sideways one', () => {
    expect(dockPulled(press, { x: 195, y: 800, at: 1200 }, 390)).toBe(false);
    expect(dockPulled(press, { x: 195, y: 750, at: 1700 }, 390)).toBe(false);
    expect(dockPulled(press, { x: 295, y: 760, at: 1200 }, 390)).toBe(false);
  });
  it('does not start within 24 px of either side edge', () => {
    expect(PULL_EDGE_PX).toBe(24);
    expect(dockPulled({ ...press, x: 10 }, { x: 10, y: 750, at: 1200 }, 390)).toBe(false);
    expect(dockPulled({ ...press, x: 380 }, { x: 380, y: 750, at: 1200 }, 390)).toBe(false);
    expect(dockPulled({ ...press, x: 24 }, { x: 24, y: 750, at: 1200 }, 390)).toBe(true);
  });
});

describe('the hint of the pull', () => {
  it('is one hint of the list, under 90 characters, that says the line can be pulled up', () => {
    const hint = HINTS.filter((h) => h.event === DOCK_CLOSED);
    expect(hint).toHaveLength(1);
    expect(hint[0].text.length).toBeLessThan(90);
    expect(hint[0].text).toMatch(/pull/i);
    expect(hint[0].text).toMatch(/line/i);
    expect(LISTED_HINTS).toContain(hint[0]);
  });
  it('is under Tips in Help', () => {
    const body = helpPageById('tips')?.body.join(' ') ?? '';
    expect(body).toContain(HINTS.find((h) => h.event === DOCK_CLOSED)!.text);
  });
  it('is drawn once: the card is there, and the next time the dock is closed it is not', async () => {
    const first = render(<DockPullHint />);
    expect(await screen.findByText(HINTS.find((h) => h.event === DOCK_CLOSED)!.text)).toBeTruthy();
    first.unmount();
    // HintCard marks a `once` hint seen as a fire-and-forget write: wait for it to land, as the next open will
    await vi.waitFor(async () => expect(await hints.nextTip(DOCK_CLOSED)).toBeNull(), { timeout });
    render(<DockPullHint />);
    await Promise.resolve();
    expect(screen.queryByRole('note')).toBeNull();
  });
  it('is counted as seen even when the write that says so lands late (a loaded host): the test waits for it, it does not race it', async () => {
    const real = hints.dismiss.bind(hints);
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    vi.spyOn(hints, 'dismiss').mockImplementation(async (id) => {
      await held;
      return real(id);
    });
    const first = render(<DockPullHint />);
    expect(await screen.findByText(HINTS.find((h) => h.event === DOCK_CLOSED)!.text)).toBeTruthy();
    first.unmount();
    // the write has not landed: asking now still gets the tip (the window the old test read in)
    expect((await hints.nextTip(DOCK_CLOSED))?.id).toBe('dock-pull');
    release();
    await vi.waitFor(async () => expect(await hints.nextTip(DOCK_CLOSED)).toBeNull(), { timeout });
  });
});
