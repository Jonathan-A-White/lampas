// The one hint of the dock (mw-fnvjof.17.446, was mw-fnvjof.17.417's): the first time he closes the dock a Tip names the Split button that brings it back (src/tips/hints.ts); no swipe up on the chapter line does it
// any more (it fired on Android's swipe up for Home). The swipe measure stays: the bars' swipe away uses it (src/ui/swipeAway.ts). The button itself is tests/e2e/dock-door-pull.spec.ts.
import '@testing-library/react/dont-cleanup-after-each';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { helpPageById } from '../../src/help';
import { DockBackHint } from '../../src/reader/split/DockBackHint';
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

describe('the hint of the first close', () => {
  it('is one hint of the list, under 90 characters, that names the Split button and no gesture', () => {
    const hint = HINTS.filter((h) => h.event === DOCK_CLOSED);
    expect(hint).toHaveLength(1);
    expect(hint[0].text.length).toBeLessThan(90);
    expect(hint[0].text).toMatch(/split button/i);
    expect(hint[0].text).not.toMatch(/pull|swipe/i);
    expect(LISTED_HINTS).toContain(hint[0]);
  });
  it('is under Tips in Help', () => {
    const body = helpPageById('tips')?.body.join(' ') ?? '';
    expect(body).toContain(HINTS.find((h) => h.event === DOCK_CLOSED)!.text);
  });
  it('is drawn once: the card is there, and the next time the dock is closed it is not', async () => {
    const first = render(<DockBackHint />);
    expect(await screen.findByText(HINTS.find((h) => h.event === DOCK_CLOSED)!.text)).toBeTruthy();
    first.unmount();
    // HintCard marks a `once` hint seen as a fire-and-forget write: wait for it to land, as the next open will
    await vi.waitFor(async () => expect(await hints.nextTip(DOCK_CLOSED)).toBeNull(), { timeout });
    render(<DockBackHint />);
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
    const first = render(<DockBackHint />);
    expect(await screen.findByText(HINTS.find((h) => h.event === DOCK_CLOSED)!.text)).toBeTruthy();
    first.unmount();
    // the write has not landed: asking now still gets the tip (the window the old test read in)
    expect((await hints.nextTip(DOCK_CLOSED))?.id).toBe('dock-back');
    release();
    await vi.waitFor(async () => expect(await hints.nextTip(DOCK_CLOSED)).toBeNull(), { timeout });
  });
});
