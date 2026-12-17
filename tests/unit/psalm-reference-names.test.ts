// tests/unit/psalm-reference-names.test.ts — mw-fnvjof.17.468: one psalm is named 'Psalm 23:1' wherever a screen builds the reference by hand from the chapter's book ('Psalms'),
// as Copy (copyReference) and the diagram (diagramReference) name it; the ledger of questions he has been asked still finds an entry kept under the old 'Psalms 23:1'.
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Chapter } from '../../src/data/chapter';
import type { Word } from '../../src/data/db';
import { db } from '../../src/data/db';
import { drawDrill } from '../../src/data/drill';
import { seenKey } from '../../src/data/grammar/fetchedItems';
import { ideaExamples } from '../../src/data/grammar/ideaSheet';
import { lemmaKeyOf, normaliseLemma } from '../../src/data/lemma';
import { formsOf } from '../../src/data/quiz';
import { SEED_WORDS } from '../../src/data/seed-words';
import { askedKeys, noteSeen } from '../../src/data/repositories';
import { referenceName } from '../../src/data/books';

// Romans 8's Greek, named as a chapter of Psalms: the book is all the reference reads
const rom8 = JSON.parse(readFileSync('public/data/rom/8.json', 'utf8')) as Chapter;
const psalm: Chapter = { ...rom8, book: 'Psalms', code: 'psa', chapter: 23 };
const nfc = (s: string) => s.normalize('NFC');

const seed = (lemma: string): Word => {
  const s = SEED_WORDS.find((w) => nfc(normaliseLemma(w.lemma).headword) === lemma)!;
  const { headword, lemmas } = normaliseLemma(s.lemma);
  return { lemma: headword, lang: 'grc', lemmas, gloss: s.gloss, lesson: s.lesson, state: 'solid', since: 0 };
};

describe('a hand-built reference names one psalm in the singular', () => {
  it('referenceName: Psalms is Psalm, any other book keeps its name', () => {
    expect(referenceName('Psalms')).toBe('Psalm');
    expect(referenceName('Romans')).toBe('Romans');
    expect(referenceName('1 John')).toBe('1 John');
  });

  it("the Quick test's place of a word: 'Psalm 23:n'", () => {
    const places = formsOf(psalm, seed('θεός'));
    expect(places.length).toBeGreaterThan(0);
    for (const p of places) expect(p.reference).toBe(`Psalm 23:${p.verse}`);
  });

  it("the Parsing drill's question: 'Psalm 23:n'", () => {
    const round = drawDrill(psalm, [seed('θεός'), seed('σύ'), seed('λέγω'), seed('εἰμί')], () => 0.3, 20);
    expect(round.length).toBeGreaterThan(0);
    for (const q of round) expect(q.reference).toBe(`Psalm 23:${q.verse}`);
  });

  it("an idea sheet's example: 'Psalm 23:n'", () => {
    const found = ideaExamples('case-genitive', [psalm]);
    expect(found.length).toBeGreaterThan(0);
    for (const e of found) expect(e.reference).toBe(`Psalm 23:${e.verse}`);
  });

  it('another book is named as it always was', () => {
    const found = ideaExamples('case-genitive', [rom8]);
    expect(found.length).toBeGreaterThan(0);
    for (const e of found) expect(e.reference).toBe(`Romans 8:${e.verse}`);
    expect(lemmaKeyOf('λόγος')).toBeTruthy();
  });
});

describe("the ledger of questions he has been asked finds an entry kept as 'Psalms 23:1'", () => {
  beforeEach(async () => {
    await db.open();
    await db.settings.clear();
  });

  it('the key of a question is the same under either name', () => {
    expect(seenKey({ prompt: 'Tap the genitive', ref: 'Psalm 23:1' })).toBe(seenKey({ prompt: 'Tap the genitive', ref: 'Psalms 23:1' }));
    expect(seenKey({ prompt: 'Tap the genitive', ref: 'Romans 8:1' })).not.toBe(seenKey({ prompt: 'Tap the genitive', ref: 'Romans 8:2' }));
  });

  it("a question kept under 'Psalms 23:1' counts as asked when it is asked again as 'Psalm 23:1'", async () => {
    await db.settings.put({ key: 'seenItems.case-genitive', value: JSON.stringify([{ prompt: 'Tap the genitive', ref: 'Psalms 23:1' }]) });
    expect(await askedKeys('case-genitive')).toContain(seenKey({ prompt: 'Tap the genitive', ref: 'Psalm 23:1' }));
    await noteSeen({ kind: 'tap-form', ideaId: 'case-genitive', prompt: 'Tap the genitive', options: ['a', 'b', 'c', 'd'], right: 'a', ref: 'Psalm 23:1' });
    expect(await askedKeys('case-genitive')).toHaveLength(1);
  });
});
