// tests/support/timeouts.ts — the waits the tests share. The numbers are pwa-kit/test-preset's (one source; PROVISIONAL there), re-exported here
// under the names the tests already use (tests/unit/async-wait.test.ts, hook-timeouts.test.ts and playwright-timeouts.test.ts hold them).
import { ASYNC_WAIT_MS as PRESET_ASYNC_WAIT_MS, HOOK_TIMEOUT_MS, playwrightTimeouts } from 'pwa-kit/test-preset';

/**
 * How many times the preset's wait this rig waits (mw-indx1x6.134). The preset's 10 s was outrun by steps that pass alone, at host load 14 to 34 of 8 to 20 cores
 * (welcome, reading-check, free-to-read, variants-reader, copy-hold, sermons, sermons-settings, themes): a screen that loads in 3 s alone took over 10 s.
 * The scale is here, in the one place the number is made, because the preset is pwa-kit's and is not ours to edit; the testTimeout (40 s) stays above it.
 */
export const LOADED_HOST_SCALE = 2;

/** How long every jsdom findBy*, findAllBy* and waitFor waits before it gives up (tests/setup.ts configures it); the library's own 1 s is outrun by a loaded host. */
export const ASYNC_WAIT_MS = PRESET_ASYNC_WAIT_MS * LOADED_HOST_SCALE;

/**
 * The testTimeout of a step file whose one step is a long chain: a run of writes that every drawn Settings row re-reads over fake-indexeddb (languages.steps.tsx: 30 s alone beside one other
 * file on a calm 8-core host), or a walk of every control of the sheets over a word, some hundred taps (study-this.steps.tsx). In gate part 6 under load (815 s) such a step outran the 40 s
 * of the preset and the 90 s that languages.steps.tsx set for itself, and passed alone (mw-qtu3zvz.290). A file sets it with `vi.setConfig({ testTimeout: LONG_STEP_TEST_MS })`: the waits
 * inside the step still fail after one ASYNC_WAIT_MS with nothing moving (tests/support/wait-progress.ts), so this budget is only for a step that is getting on, never a stuck one.
 * tests/unit/long-step-timeouts.test.ts holds the number and the files.
 */
export const LONG_STEP_TEST_MS = 300_000;

/**
 * How long a hook that removes a build's output, runs a build or starts a child process may take (mw-5r3p30.420).
 * vitest's hookTimeout is 10 s: a rmSync of two vite build dirs outran it on a loaded host (load ~5) and failed a whole run.
 * Give such a hook this as its last argument: `afterAll(() => rmSync(dir, { recursive: true, force: true }), HOOK_TIMEOUT_MS)`
 * (tests/unit/hook-timeouts.test.ts holds every one to it).
 */
export { HOOK_TIMEOUT_MS };

/**
 * How long a hook or test that waits for the shared Septuagint builds may take (bug mw-u2w5klk.349.475): sharedShip('base') then sharedShip('model') (tests/support/lxx-shared-ship.ts),
 * making or waiting for BOTH, one after the other. On the desktop under load each build took 11 to 18 minutes (batch 1104, 2026-12-25), so 10 * HOOK_TIMEOUT_MS (20 minutes) cut off a hook
 * with nothing wrong; 60 minutes is two builds at 18 minutes each with room over. It is only a last stop: a build that fails still throws at once to every asker (its .failed file) and a
 * builder that died is still noticed by its pid. Every hook and test that asks sharedShip names it (tests/unit/hook-timeouts.test.ts).
 */
export const SHARED_SHIPS_TIMEOUT_MS = 60 * 60_000;

/** What a Playwright expect() waits (playwright.config.ts expect.timeout; its own is 5 s, which a loaded host outruns: mw-5r3p30.713). A spec never passes a shorter `timeout:`. */
export const PLAYWRIGHT_EXPECT_MS = playwrightTimeouts.expect.timeout;
/** How long a Playwright test may run (playwright.config.ts timeout). */
export const PLAYWRIGHT_TEST_MS = playwrightTimeouts.timeout;
