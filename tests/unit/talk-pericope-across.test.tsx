// tests/unit/talk-pericope-across.test.tsx — the Talk and the quiz about a pericope that runs across a chapter end (Isaiah 3:16-4:1, mw-fnvjof.17.387): the Verse view opened at the passage
// of Isaiah 3:16 is the whole pericope (src/data/passage.ts pericopeAt), so the talk about it names 'Isaiah 3:16-4:1', is kept under that key and carries the Hebrew and the English of 4:1
// as well as of 3:16-26. Postern is the fake (tests/support/fake-postern.ts); fetch serves the chapters from disk. A pericope that ends inside its chapter is as it was (Isaiah 3:1-15).
import { readFileSync } from 'node:fs';
import { renderHook, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { markSupplied, type Chapter } from '../../src/data/chapter';
import { db } from '../../src/data/db';
import { passageAt, passageVerse, unitId, unitReference, withOnward } from '../../src/data/passage';
import { placeOf, talkLabel } from '../../src/share/talkPlace';
import { useTalkScope } from '../../src/share/talkScope';
import { stubChapterFetch } from '../support/chapter-fetch';
import { hebrewPointedForm } from '../../src/speech/hebrewPronunciation';
import { putAtLevels } from '../../features/steps/levels';
import { fake, open, openTalk, send, sheet } from '../../features/steps/bible-talk/support';

const chapterOf = (book: string, n: number) => JSON.parse(readFileSync(`public/data/${book}/${n}.json`, 'utf8')) as Chapter;
const isaiah3 = chapterOf('isa', 3);
const isaiah4 = chapterOf('isa', 4);
const englishOf = (chapter: Chapter, from: number, to: number): string => chapter.verses.filter((v) => v.n >= from && v.n <= to).map((v) => v.e.map(markSupplied).join(' ')).join(' ');
const hebrewOf = (chapter: Chapter, from: number, to: number): string => chapter.verses.filter((v) => v.n >= from && v.n <= to).flatMap((v) => v.g.map((w) => hebrewPointedForm(w.t))).join(' ');

async function openAt(hash: string): Promise<void> {
  await open(undefined, false, hash);
  // the Verse view reads the Hebrew dial when it opens: set it before the passage is opened
  await putAtLevels({ hebrew: 1 });
  await waitFor(async () => expect((await db.settings.get('hebrewInterest'))?.value).toBe('1'));
}

describe('the Talk about a pericope that runs across a chapter end', () => {
  it('Isaiah 3:16 names Isaiah 3:16-4:1 and carries the Hebrew and the English of 4:1', async () => {
    await openAt('#/?b=isa&c=3&view=english&weave=off&p=16');
    await screen.findByRole('region', { name: 'Verse view' });
    // the tutor's door (the floating ?) asks about what the Verse view shows
    await openTalk();
    expect(sheet()).toHaveTextContent('Talk about Isaiah 3:16-4:1');
    await send('What is this about?');
    await waitFor(() => expect(fake.received).toHaveLength(1));
    const input = fake.received[0].input;
    expect(input.reference).toBe('Isaiah 3:16-4:1');
    expect(String(input.english)).toContain(englishOf(isaiah4, 1, 1));
    expect(String(input.english)).toContain(englishOf(isaiah3, 16, 26));
    expect(String(input.hebrew)).toContain(hebrewOf(isaiah4, 1, 1));
    expect(input.verses).toBe('3:16-4:1');
  });
});

describe('the key of a talk about a pericope that runs across a chapter end', () => {
  it('names the chapter and verse it ends at, and is read back', () => {
    expect(placeOf('isa.3.16-4:1')).toEqual({ kind: 'bible', book: 'isa', chapter: 3, unit: '16-4:1', quiz: false });
    expect(placeOf('isa.3.16-4:1:quiz')).toMatchObject({ unit: '16-4:1', quiz: true });
    expect(placeOf('isa.3.16-4:')).toBeNull();
    expect(talkLabel('isa.3.16-4:1')).toBe('Isaiah 3:16-4:1');
    expect(talkLabel('isa.3.16-4:1:quiz')).toBe('Quiz on Isaiah 3:16-4:1');
  });

  it('the passage as one Verse is keyed and named by where it ends', () => {
    const passage = passageAt(isaiah3.verses, 16)!;
    const whole = withOnward(passage, [{ chapter: 4, verses: isaiah4.verses.slice(0, 1) }]);
    const verse = passageVerse(whole);
    expect(verse).toMatchObject({ n: 16, to: 26, across: { chapter: 4, to: 1 } });
    expect(unitId(verse)).toBe('16-4:1');
    expect(unitReference('Isaiah 3', verse)).toBe('Isaiah 3:16-4:1');
    expect(verse.g.length).toBe(passage.verses.flatMap((v) => v.g).length + isaiah4.verses[0].g.length);
    // a passage that ends in its chapter is as it was
    expect(unitId(passageVerse(passageAt(isaiah3.verses, 1)!))).toBe('1-15');
  });

  it('opens the Talk of the key with the whole pericope, and a key that does not end where the pericope does is no talk', async () => {
    stubChapterFetch();
    const across = renderHook(() => useTalkScope('isa.3.16-4:1')).result;
    await waitFor(() => expect(across.current).toMatchObject({ status: 'ready' }));
    const state = across.current;
    if (state?.status !== 'ready') throw new Error('not ready');
    expect(state.scope.verse).toMatchObject({ n: 16, to: 26, across: { chapter: 4, to: 1 } });
    expect(state.scope.verse?.e.length).toBeGreaterThan(passageAt(isaiah3.verses, 16)!.verses.flatMap((v) => v.e).length);
    const wrong = renderHook(() => useTalkScope('isa.3.16-4:2')).result;
    await waitFor(() => expect(wrong.current).toMatchObject({ status: 'failed' }));
    // the key an older talk was kept under still opens the chapter's part of the passage
    const old = renderHook(() => useTalkScope('isa.3.16-26')).result;
    await waitFor(() => expect(old.current).toMatchObject({ status: 'ready' }));
  });
});
