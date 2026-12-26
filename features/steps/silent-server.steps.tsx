// features/steps/silent-server.steps.tsx — runs features/silent-server.feature (mw-f55d4hx): a server that stays silent,
// against the real pwa-kit and bsv-kit. Only setTimeout is faked, so the limits pass without being waited for.
import '@testing-library/react/dont-cleanup-after-each';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterAll, expect, vi } from 'vitest';
import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber';
import { door } from 'bsv-kit/bsv';
import { startAppUpdates } from 'pwa-kit/app-update';
import { fetchChangelog, hasNewsSince } from 'pwa-kit/whats-new';
import { APP_SEMVER } from '../../src/config';
import { LicenceProvider } from '../../src/gate/LicenceProvider';
import { UnlockPage } from '../../src/gate/UnlockPage';
import { UpdateBanner } from '../../src/UpdateBanner';
import { WhatsNewSection } from '../../src/whatsNew/WhatsNewSection';
import { fakeSetup, fakeWorker } from '../../tests/support/fake-registration';
import { ISSUER_PUB } from '../../tests/support/licence-chain';
import { ASYNC_WAIT_MS } from '../../tests/support/timeouts';

const feature = await loadFeature('features/silent-server.feature');
const timeout = ASYNC_WAIT_MS;

/** A fetch that never answers: like a real one, it only rejects when its signal is aborted. */
const silent = (_input: RequestInfo | URL, init?: RequestInit) =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
  });

const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const asked = (fetchFn: ReturnType<typeof vi.fn>, part: string) =>
  vi.waitFor(() => expect(fetchFn.mock.calls.some(([url]) => String(url).includes(part))).toBe(true), { timeout });

describeFeature(feature, ({ Scenario, BeforeEachScenario, AfterEachScenario }) => {
  let stop: (() => void) | undefined;
  let server = vi.fn(silent);

  BeforeEachScenario(() => {
    cleanup();
    window.localStorage.clear();
    window.sessionStorage.clear();
    server = vi.fn(silent);
    vi.stubGlobal('fetch', server);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }); // clock: the kits' time limits
  });
  AfterEachScenario(() => {
    stop?.();
    stop = undefined;
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(navigator, 'serviceWorker');
  });
  afterAll(() => cleanup());

  Scenario('Check for updates gives up on a server that never answers', ({ Given, When, Then, And }) => {
    Given("What's new is open and the server never answers", () => {
      const registration = { update: async () => undefined, waiting: null, installing: null, active: { scriptURL: '/sw.js' } };
      Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { getRegistration: async () => registration } });
      render(<WhatsNewSection />);
    });
    When('he taps "Check for updates" and 10 seconds pass', async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Check for updates' }));
      await asked(server, '/sw.js');
      await pass(10_000);
    });
    Then('"Couldn\'t check" stands beside "Check for updates"', () => {
      expect(screen.getByText("Couldn't check")).toBeVisible();
    });
    And('"Check for updates" can be tapped again', () => {
      expect(screen.getByRole('button', { name: 'Check for updates' })).toBeEnabled();
    });
  });

  Scenario('The Licence page gives up on a chain that never answers', ({ Given, When, Then }) => {
    Given('the chain never answers', () => {});
    When('the Licence page has been open for 30 seconds', async () => {
      render(
        <LicenceProvider issuer={ISSUER_PUB}>
          <UnlockPage />
        </LicenceProvider>,
      );
      await asked(server, 'whatsonchain');
      await pass(30_000);
    });
    Then('it says "Can’t reach the chain to check. Check the connection, then tap Check again."', () => {
      expect(screen.getByText('Can’t reach the chain to check. Check the connection, then tap Check again.')).toBeVisible();
    });
  });

  Scenario('A newer build is offered when its changelog never answers', ({ Given, When, Then }) => {
    Given('a newer build is waiting and the server never answers for its changelog', () => {
      const setup = fakeSetup({ waiting: fakeWorker() });
      stop = startAppUpdates(
        { container: setup.container, registration: setup.registration, reload: setup.reload },
        { version: APP_SEMVER, hasNewsSince: hasNewsSince(() => fetchChangelog('/')) },
      ).stop;
      render(<UpdateBanner />);
    });
    When('10 seconds pass', async () => {
      await asked(server, 'changelog.json');
      await pass(10_000);
    });
    Then('the update banner reads "Update ready, tap to reload"', () => {
      expect(screen.getByRole('button', { name: 'Update ready, tap to reload' })).toBeEnabled();
    });
  });

  Scenario('A sign-in code that never finishes arriving ends the request', ({ Given, When, Then }) => {
    let ended: unknown;
    Given('the backend begins its sign-in code and never finishes it', () => {
      server = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        if (String(input).endsWith('/challenge')) return new Response(new ReadableStream(), { status: 200 });
        return silent(input, init);
      });
      vi.stubGlobal('fetch', server);
    });
    When('a signed request has waited 30 seconds', async () => {
      const d = new door.Door({ baseUrl: '/api', key: new Uint8Array(32).fill(0x11), fetch: server });
      void d.fetch('/messages', { method: 'POST', body: '{}' }).then(
        (response) => (ended = response),
        (error: unknown) => (ended = error),
      );
      await asked(server, '/challenge');
      await pass(30_000);
    });
    Then('it has ended with a timeout, and nothing was sent', () => {
      expect(ended).toBeInstanceOf(door.ApiTimeoutError);
      expect((ended as InstanceType<typeof door.ApiTimeoutError>).sent).toBe(false);
      expect(server.mock.calls.filter(([url]) => String(url).endsWith('/messages'))).toHaveLength(0);
    });
  });
});
