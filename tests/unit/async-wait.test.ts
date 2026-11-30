// tests/unit/async-wait.test.ts — a findBy*/waitFor in a test waits long enough for a loaded host (mw-5r3p30.142).
// The Laptop and the desktop run the suite with other work going; a step that waits for data (the New words strip needs the chapter,
// frequency.json and the word counts) at the library's 1 s, or at a short wait of its own, refuses an unrelated landing.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { getConfig, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { vitestTimeouts } from 'pwa-kit/test-preset';
import { ASYNC_WAIT_MS, LOADED_HOST_SCALE } from '../support/timeouts';

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'e2e' ? [] : sources(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

describe('the wait of findBy* and waitFor in jsdom tests', () => {
  it('is the shared ASYNC_WAIT_MS, at least 20 s (the preset\'s 10 s outran by steps at load 14 to 34: mw-indx1x6.134), and below the test timeout', () => {
    expect(getConfig().asyncUtilTimeout).toBe(ASYNC_WAIT_MS);
    expect(LOADED_HOST_SCALE).toBeGreaterThanOrEqual(2);
    expect(ASYNC_WAIT_MS).toBeGreaterThanOrEqual(20_000);
    // a step that waits this long for something that never comes must fail on the missing element, not on the test's own clock
    expect(ASYNC_WAIT_MS).toBeLessThan(vitestTimeouts.testTimeout);
  });

  it('is not shortened by a test that passes its own timeout, and vi.waitFor always names one', () => {
    const offences: string[] = [];
    for (const file of [...sources('features'), ...sources('tests')]) {
      if (file.endsWith('async-wait.test.ts')) continue;
      readFileSync(file, 'utf8')
        .split('\n')
        .forEach((line, i) => {
          if (/\b(findBy\w+|findAllBy\w+|waitFor|waitForElementToBeRemoved)\(.*\btimeout:/.test(line)) offences.push(`${file}:${i + 1} passes its own timeout`);
          if (/\bvi\.waitFor\(/.test(line) && !/timeout/.test(line)) offences.push(`${file}:${i + 1} vi.waitFor at vitest's 1 s default`);
        });
    }
    expect(offences).toEqual([]);
  });

  it('is what a bare waitFor really waits: a row that turns solid after the old 1 s default is still found', async () => {
    // The shape of quick-test.steps.tsx's solid-words wait (mw-5r3p30.143): a store that settles late on a loaded host.
    const row = document.createElement('div');
    row.setAttribute('data-state', 'learning');
    setTimeout(() => row.setAttribute('data-state', 'solid'), 1500);
    // performance.now, not Date.now: tests/setup.ts bends Date.now (it never runs backwards, so after a clock step it moves 1 ms a reading).
    const started = performance.now();
    await waitFor(() => expect(row.getAttribute('data-state')).toBe('solid'));
    expect(performance.now() - started).toBeGreaterThanOrEqual(1400);
  });
});
