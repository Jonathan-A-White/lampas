import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect, vi } from 'vitest';
import { serveChapter } from '../../src/dataCache';
import { healPrecache, serveAsset } from '../../src/precacheGuard';
import { fakePrecache, silence } from '../../tests/support/precache-fakes';

const CSS = 'https://lampas.allmymind.org/assets/a.css';
const CHAPTER = 'https://lampas.allmymind.org/data/jhn/1.json?v=';

let storage: CacheStorage;
let outcome: 'waiting' | 'done' | 'failed';
let dataCaches: Pick<CacheStorage, 'open'>;
let read: string;

function networkNeverAnswers(entries: Record<string, Response>): void {
  storage = fakePrecache(entries).storage;
  vi.stubGlobal('fetch', vi.fn((_: unknown, init?: RequestInit) => silence(init)));
}

async function after30Seconds(start: () => Promise<unknown>): Promise<void> {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }); // clock: the answer's time limit
  void start().then(
    () => (outcome = 'done'),
    () => (outcome = 'failed'),
  );
  await vi.advanceTimersByTimeAsync(30_000);
}

/** A data cache holding one older fingerprint of the chapter asked for. */
function holdsOlderChapter(): void {
  const older = new Request(`${CHAPTER}aaaaaaaaaaaa`);
  const cache = { match: async (key: Request) => (key.url === older.url ? new Response('older text') : undefined), keys: async () => [older] };
  dataCaches = { open: async () => cache as unknown as Cache };
  vi.stubGlobal('fetch', vi.fn((_: unknown, init?: RequestInit) => silence(init)));
}

const feature = await loadFeature('features/sw-asset-guard.feature');

describeFeature(feature, ({ BeforeEachScenario, AfterEachScenario, Scenario }) => {
  BeforeEachScenario(() => {
    outcome = 'waiting';
  });
  AfterEachScenario(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  Scenario('mw-mr4xgrw.121: a request for a stylesheet the network never begins to answer is given up after 30 seconds', ({ Given, When, Then }) => {
    Given("the phone's precache holds no stylesheet and the network never answers", () => networkNeverAnswers({}));
    When('the page asks for the stylesheet and 30 seconds pass', () => after30Seconds(() => serveAsset(new Request(CSS), storage)));
    Then('the request has failed', () => {
      expect(outcome).toBe('failed');
    });
  });

  Scenario('mw-mr4xgrw.121: activating is not held by a stylesheet the network never begins to answer', ({ Given, When, Then }) => {
    Given("the phone's precache holds a stylesheet that is really the app page and the network never answers", () =>
      networkNeverAnswers({ [CSS]: new Response('<html>', { headers: { 'Content-Type': 'text/html' } }) }),
    );
    When('the worker activates and 30 seconds pass', () => after30Seconds(() => healPrecache(storage)));
    Then('the worker has finished activating', () => {
      expect(outcome).toBe('done');
    });
  });

  Scenario("mw-mr4xgrw.129: a changed chapter the network never begins to send is read from the phone's older copy", ({ Given, When, Then }) => {
    Given('the phone holds an older copy of a chapter and the network never answers', () => holdsOlderChapter());
    When('the page asks for the chapter and 30 seconds pass', () =>
      after30Seconds(async () => {
        read = await (await serveChapter(new Request(`${CHAPTER}bbbbbbbbbbbb`), dataCaches)).text();
      }),
    );
    Then('the older copy is read', () => {
      expect([outcome, read]).toEqual(['done', 'older text']);
    });
  });
});
