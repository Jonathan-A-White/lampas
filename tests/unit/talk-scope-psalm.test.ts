// tests/unit/talk-scope-psalm.test.ts — mw-fnvjof.17.501: the tutor's sheet and the questions he is asked name one psalm's verse 'Psalm 23:1' (referenceName), not 'Psalms 23:1'.
// Notes are kept by book ('book:Psalms') and talks under scopeRef (book code, chapter, verse), so neither needs a migration.
import { beforeEach, describe, expect, it } from 'vitest';
import type { Verse } from '../../src/data/chapter';
import { db } from '../../src/data/db';
import { learnerMemory } from '../../src/data/learnerMemory';
import { putNote } from '../../src/data/repositories/memory';
import { talkRef } from '../../src/data/repositories/talks';
import { helpQuestion, quizMeQuestion, scopeRef, scopeTitle } from '../../src/services/talk';

const verse = (n: number, to?: number): Verse => ({ n, ...(to === undefined ? {} : { to }), g: [], e: [] }) as Verse;

describe('scopeTitle names one psalm in the singular', () => {
  it("a verse of a psalm is 'Psalm 23:1'", () => {
    expect(scopeTitle({ title: 'Psalms 23', verse: verse(1) })).toBe('Psalm 23:1');
  });

  it("a passage is 'Psalm 23:1-3'", () => {
    expect(scopeTitle({ title: 'Psalms 23', verse: verse(1, 3) })).toBe('Psalm 23:1-3');
  });

  it("the title with no verse stays 'Psalms 23' (that name waits on mw-fnvjof.17.474)", () => {
    expect(scopeTitle({ title: 'Psalms 23', verse: null })).toBe('Psalms 23');
  });

  it("another book keeps its name: 'Romans 8:28'", () => {
    expect(scopeTitle({ title: 'Romans 8', verse: verse(28) })).toBe('Romans 8:28');
  });

  it('the questions sent as his turn carry it', () => {
    const title = scopeTitle({ title: 'Psalms 23', verse: verse(1) });
    expect(quizMeQuestion(title)).toBe('Quiz me on Psalm 23:1.');
    expect(helpQuestion({ lemma: 'κύριος' } as Parameters<typeof helpQuestion>[0], title)).toContain('Psalm 23:1');
  });
});

describe('nothing kept on his phone is lost', () => {
  beforeEach(async () => {
    await db.open();
    await db.settings.clear();
  });

  it("a note kept as book:Psalms is found by 'Psalm 23:1' and by 'Psalms 23:1' alike", async () => {
    await putNote('book:Psalms', 'He knows this psalm by heart.', 'me', 1);
    const old = await learnerMemory('Psalms 23:1');
    expect(old?.notes.map((n) => n.name)).toEqual(['book:Psalms']);
    expect(await learnerMemory('Psalm 23:1')).toEqual(old);
  });

  it('the talk kept for Psalm 23 verse 1 is kept under the same key', () => {
    expect(scopeRef('psa', 23, { verse: verse(1) })).toBe(talkRef('psa', 23, '1'));
  });
});
