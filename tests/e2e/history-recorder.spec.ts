// tests/e2e/history-recorder.spec.ts — History's recorder in the built app at 390x844 (mw-fi2wq9i.2, src/history/recorder.ts): a place picked, one the tutor takes him to, swipes, the phone's Back,
// a cold open and the order of the chapter's paint and the recorder's write. Nothing of History is on screen yet, so the stops are read from the phone's database.
import { expect, test, type Page } from '@playwright/test';
import { TALK_ANSWER, makeFakePostern } from '../support/fake-postern';
import { swipe } from '../support/gesture';
import { routePostern } from '../support/playwright-postern';
import { openSettings, settingsHeading } from './openSettings';
import { openTutor } from './open-tutor';
import { shot } from './shot';
import { talkField } from './talk-field';
import { openUnlocked } from './unlocked';
import { openVerseView } from './verse-view';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

interface Stop {
  id: string;
  place: { book: string; chapter: number };
  heading?: string;
  parent?: string;
  means: string;
  visits: Array<{ chapter: { book: string; chapter: number }; start: number }>;
}

/** The stops kept, in no order to lean on: the times on them are the host's clock, which WSL2 steps back a second and a half every half minute (mw-fi2wq9i.32). */
const stops = (page: Page): Promise<Stop[]> =>
  page.evaluate(
    () =>
      new Promise<Stop[]>((resolve, reject) => {
        const open = indexedDB.open('lampas');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const all = db.transaction(['stops']).objectStore('stops').getAll();
          all.onsuccess = () => {
            db.close();
            resolve(all.result as Stop[]);
          };
          all.onerror = () => reject(all.error);
        };
      }),
  );

const nameOf = (s: Stop) => `${s.place.book} ${s.place.chapter}`;
const visitsOf = (s: Stop) => s.visits.map((v) => `${v.chapter.book} ${v.chapter.chapter}`);
const namesOf = (all: Stop[]) => all.map(nameOf).sort();
/** The stop of that chapter: see `stops`. */
const stopOf = (all: Stop[], name: string) => all.find((s) => nameOf(s) === name)!;
/** 'Here': the stop the entry he is on carries, with the visits it has: coming back to it is one more. */
async function here(page: Page): Promise<{ name: string; visits: number } | undefined> {
  const id = await page.evaluate(() => (window.history.state as { historyStop?: string } | null)?.historyStop);
  const stop = (await stops(page)).find((s) => s.id === id);
  return stop && { name: nameOf(stop), visits: stop.visits.length };
}

/** The page's clock steps back, as the desktop's does (mw-fi2wq9i.32), by far more than any step it takes: the times on the stops are then no order to lean on. */
const clockStepsBack = (page: Page) =>
  page.evaluate(() => {
    const now = Date.now.bind(Date);
    Date.now = () => now() - 60_000;
  });

const chapterTitle = (page: Page, name: string) => page.getByRole('heading', { name, level: 1 });

async function pick(page: Page, book: string, chapter: number): Promise<void> {
  await page.getByRole('heading', { level: 1 }).getByRole('button').click();
  const picker = page.getByRole('dialog', { name: 'Choose a chapter' });
  await picker.getByRole('button', { name: book, exact: true }).click();
  await picker.getByRole('button', { name: `Chapter ${chapter}`, exact: true }).click();
  await expect(chapterTitle(page, `${book} ${chapter}`)).toBeVisible();
  await expect(picker).toHaveCount(0);
}

/** His first pick, from the chapter `openApp` leaves him on; the page's time runs from here. */
async function pickFirst(page: Page, book: string, chapter: number): Promise<void> {
  await pick(page, book, chapter);
  await page.clock.setSystemTime(await page.evaluate(() => Date.now()));
}

/** Asks the tutor to take him to a chapter; the answer's go opens it. */
async function talkLinkTo(page: Page, book: string, chapter: number): Promise<void> {
  await openTutor(page);
  const sheet = page.getByRole('dialog', { name: /^Talk about / });
  await (await talkField(sheet)).fill(`take me to ${book} ${chapter}`);
  await sheet.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(chapterTitle(page, `${book} ${chapter}`)).toBeVisible();
}

async function openApp(page: Page): Promise<void> {
  const fake = makeFakePostern();
  fake.autoReply = { status: 'answered', answer: { ...TALK_ANSWER, answer: 'Taking you to John 1.', go: { book: 'John', chapter: 1 } } };
  await routePostern(page, fake);
  await openUnlocked(page);
  // the page's Date stands still until the first pick: a loaded host can be longer on the way there than the ten seconds that make the chapter the app opened on a stop (OPENING_MS, src/history/recorder.ts)
  await page.clock.setFixedTime(Date.now());
  await page.goto('/');
  await expect(chapterTitle(page, 'Romans 8')).toBeVisible();
  await expect(page.locator('[data-verse="1"]')).toBeVisible();
}

test('a picked place and a talk link make two stops; Back, a sheet, the Verse view, Settings and a cold open add none', async ({ page, context }) => {
  await openApp(page);
  await pickFirst(page, 'Genesis', 1);
  await clockStepsBack(page);
  await talkLinkTo(page, 'John', 1);
  await expect.poll(async () => namesOf(await stops(page))).toEqual(['gen 1', 'jhn 1']);

  await clockStepsBack(page);
  await page.goBack();
  await expect(chapterTitle(page, 'Genesis 1')).toBeVisible();
  await expect.poll(() => here(page)).toEqual({ name: 'gen 1', visits: 2 });

  // the Talk sheet comes back with that Back (the tutor took him from it): the phone's Back closes it
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await openVerseView(page, 2);
  await page.goBack();
  await expect(page.getByRole('region', { name: 'Verse view' })).toHaveCount(0);
  await openSettings(page);
  await expect(settingsHeading(page)).toBeVisible();
  await page.goBack();
  await expect(chapterTitle(page, 'Genesis 1')).toBeVisible();

  const kept = await stops(page);
  expect(namesOf(kept)).toEqual(['gen 1', 'jhn 1']);
  const [genesis, john] = [stopOf(kept, 'gen 1'), stopOf(kept, 'jhn 1')];
  expect([genesis.heading, john.heading]).toEqual(['The Creation', 'The Beginning']);
  expect([genesis.parent, john.parent]).toEqual([undefined, genesis.id]);
  expect([genesis.visits.length, john.visits.length]).toEqual([2, 1]);
  expect(await here(page)).toEqual({ name: 'gen 1', visits: 2 });
  await shot(page, 'history-recorder');

  // the app closed and opened again: the trail is rebuilt and nothing of it is a visit
  await page.close();
  const again = await context.newPage();
  await again.goto('/');
  await expect(chapterTitle(again, 'Genesis 1')).toBeVisible();
  await expect(again.locator('[data-verse="1"]')).toBeVisible();
  expect((await stops(again)).map(visitsOf)).toEqual(kept.map(visitsOf));
});

test('after a close and an open, the phone’s Back to a chapter is a new stop of means back', async ({ page, context }) => {
  await openApp(page);
  // each pick at a time of the test's own, a second on: a tab opened takes 'here' from the visit that began last (resume, src/history/journey.ts), which neither a Date held still nor the host's clock, stepping back, can say
  const opened = await page.evaluate(() => Date.now());
  for (const [i, [book, chapter]] of ([['Genesis', 1], ['John', 3], ['Exodus', 2]] as const).entries()) {
    await page.clock.setFixedTime(opened + (i + 1) * 1000);
    await pick(page, book, chapter);
  }
  await expect.poll(async () => namesOf(await stops(page))).toEqual(['exo 2', 'gen 1', 'jhn 3']);
  // the table gives the stops back by id, which is no order to lean on (newId): the new ones are told by not being among these
  const before = await stops(page);
  await page.close();

  const again = await context.newPage();
  await again.goto('/');
  await expect(chapterTitle(again, 'Exodus 2')).toBeVisible();
  // twice: the first Back draws a new Reader, which hears of the second one's popstate after the recorder was listening
  for (const name of ['John 3', 'Genesis 1']) {
    await expect(again.locator('[data-verse="1"]')).toBeVisible();
    await again.goBack();
    await expect(chapterTitle(again, name)).toBeVisible();
  }

  await expect.poll(async () => namesOf(await stops(again))).toEqual(['exo 2', 'gen 1', 'gen 1', 'jhn 3', 'jhn 3']);
  const fresh = (await stops(again)).filter((s) => !before.some((b) => b.id === s.id));
  expect(namesOf(fresh)).toEqual(['gen 1', 'jhn 3']);
  const [genesis, john] = [stopOf(fresh, 'gen 1'), stopOf(fresh, 'jhn 3')];
  expect([john.means, genesis.means]).toEqual(['back', 'back']);
  // Exodus 2, then John 3, then Genesis 1: each new stop hangs from the one he stepped back from
  expect([john.parent, genesis.parent]).toEqual([stopOf(before, 'exo 2').id, john.id]);
});

test('three chapters swiped through are one stop with three visits', async ({ page }) => {
  await page.clock.install();
  await openApp(page);
  await pickFirst(page, 'Genesis', 1);
  for (const chapter of [2, 3]) {
    await expect(page.locator('[data-verse="1"]')).toBeVisible();
    await swipe(page, [330, 500], [90, 510]);
    await expect(chapterTitle(page, `Genesis ${chapter}`)).toBeVisible();
  }
  await expect.poll(async () => (await stops(page)).map(visitsOf)).toEqual([['gen 1', 'gen 2', 'gen 3']]);
});

test('the chapter is on screen before the recorder writes about it', async ({ page }) => {
  // every write of a stop notes the heading of the page and the verses drawn at that moment
  await page.addInitScript(() => {
    const writes: Array<{ book: string; title: string; verses: number }> = [];
    (window as unknown as { __writes: typeof writes }).__writes = writes;
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...args: Parameters<typeof put>) {
      if (this.name === 'stops') {
        const stop = args[0] as { place: { book: string } };
        writes.push({ book: stop.place.book, title: document.querySelector('h1')?.textContent ?? '', verses: document.querySelectorAll('[data-verse]').length });
      }
      return put.apply(this, args);
    };
  });
  await openApp(page);
  await pickFirst(page, 'Genesis', 1);
  await expect.poll(async () => (await stops(page)).map((s) => s.heading)).toEqual(['The Creation']);
  const writes = await page.evaluate(() => (window as unknown as { __writes: Array<{ title: string; verses: number }> }).__writes);
  expect(writes.length).toBeGreaterThan(0);
  for (const write of writes) {
    expect(write.title).toContain('Genesis 1');
    expect(write.verses).toBeGreaterThan(0);
  }
});
