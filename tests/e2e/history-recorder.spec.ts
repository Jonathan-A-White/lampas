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

/** The stops kept, in the order he first reached them. */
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
            resolve((all.result as Stop[]).sort((a, b) => a.visits[0].start - b.visits[0].start));
          };
          all.onerror = () => reject(all.error);
        };
      }),
  );

const nameOf = (s: Stop) => `${s.place.book} ${s.place.chapter}`;
const visitsOf = (s: Stop) => s.visits.map((v) => `${v.chapter.book} ${v.chapter.chapter}`);
/** 'Here': the stop visited last. */
const here = (all: Stop[]) => nameOf([...all].sort((a, b) => b.visits.at(-1)!.start - a.visits.at(-1)!.start)[0]);

const chapterTitle = (page: Page, name: string) => page.getByRole('heading', { name, level: 1 });

async function pick(page: Page, book: string, chapter: number): Promise<void> {
  await page.getByRole('heading', { level: 1 }).getByRole('button').click();
  const picker = page.getByRole('dialog', { name: 'Choose a chapter' });
  await picker.getByRole('button', { name: book, exact: true }).click();
  await picker.getByRole('button', { name: `Chapter ${chapter}`, exact: true }).click();
  await expect(chapterTitle(page, `${book} ${chapter}`)).toBeVisible();
  await expect(picker).toHaveCount(0);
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
  await page.goto('/');
  await expect(chapterTitle(page, 'Romans 8')).toBeVisible();
  await expect(page.locator('[data-verse="1"]')).toBeVisible();
}

test('a picked place and a talk link make two stops; Back, a sheet, the Verse view, Settings and a cold open add none', async ({ page, context }) => {
  await openApp(page);
  await pick(page, 'Genesis', 1);
  await talkLinkTo(page, 'John', 1);
  await expect.poll(async () => (await stops(page)).map(nameOf)).toEqual(['gen 1', 'jhn 1']);

  await page.goBack();
  await expect(chapterTitle(page, 'Genesis 1')).toBeVisible();
  await expect.poll(async () => here(await stops(page))).toBe('gen 1');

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
  expect(kept.map(nameOf)).toEqual(['gen 1', 'jhn 1']);
  expect(kept.map((s) => s.heading)).toEqual(['The Creation', 'The Beginning']);
  expect(kept[1].parent).toBe(kept[0].id);
  expect(kept.map((s) => s.visits.length)).toEqual([2, 1]);
  expect(here(kept)).toBe('gen 1');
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
  await pick(page, 'Genesis', 1);
  await pick(page, 'John', 3);
  await pick(page, 'Exodus', 2);
  await expect.poll(async () => (await stops(page)).map(nameOf)).toEqual(['gen 1', 'jhn 3', 'exo 2']);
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

  await expect.poll(async () => (await stops(again)).map(nameOf)).toEqual(['gen 1', 'jhn 3', 'exo 2', 'jhn 3', 'gen 1']);
  expect((await stops(again)).slice(3).map((s) => s.means)).toEqual(['back', 'back']);
});

test('three chapters swiped through are one stop with three visits', async ({ page }) => {
  await page.clock.install();
  await openApp(page);
  await pick(page, 'Genesis', 1);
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
  await pick(page, 'Genesis', 1);
  await expect.poll(async () => (await stops(page)).map((s) => s.heading)).toEqual(['The Creation']);
  const writes = await page.evaluate(() => (window as unknown as { __writes: Array<{ title: string; verses: number }> }).__writes);
  expect(writes.length).toBeGreaterThan(0);
  for (const write of writes) {
    expect(write.title).toContain('Genesis 1');
    expect(write.verses).toBeGreaterThan(0);
  }
});
