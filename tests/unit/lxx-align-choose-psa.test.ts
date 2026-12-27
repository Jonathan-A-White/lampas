// tests/unit/lxx-align-choose-psa.test.ts — the model pass over Psalms, the real data (story mw-u2w5klk.349.13; a book's real-data tests are in its own file, tests/unit/lxx-align-choose-<code>.test.ts,
// so that a pass over another book writes no line of the shared file: docs/lxx-align.md 'A pairing pass').
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Chapter, Verse } from '../../src/data/chapter';
import { alignFileChapters, readExpect } from '../../scripts/lxx/align-expect';
import { runShip, type Shipped } from '../../scripts/lxx/ship';
import { joined } from '../support/lxx-align-choose';
import { lxxRawData } from '../support/lxx-real-data';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';

// Psalms with the model pass (story mw-u2w5klk.349.13; the Governor's 2026-11-10 'I tap removed and get this', Genesis 20:1, for every book). Psalms has a Morpheus cache on the Laptop (docs/lxx-align/psa.txt records 'Morpheus mapping: 12.'), but this block
// ships with --no-morpheus on Psalms alone, so it needs only the pinned raw sources (data/raw/lxx, this checkout's or the Laptop's lent ones: tests/support/lxx-real-data.ts lxxRawData) and judges the same chapters on every host.
// The chapters of the pass are the files of data/lxx/align (psa-<nn>.tsv), done in the order the ship ships them: the first chapter left (Psalms 60 after mw-u2w5klk.349.445) is the next batch's. Each file's reasons for a content word left with no Greek
// are in data/lxx/align/psa.expect.json (the generic checks of the Genesis block read it too, on a host with the Genesis cache).
const real = lxxRawData();
describe.skipIf(!real.run)('Psalms with the model pass', () => {
  const PSA: ReadonlyArray<readonly [string, string]> = [['Psa', 'Psalms']];
  const dirs: string[] = [];
  let withModel: Map<number, Chapter>;
  let base: Map<number, Chapter>;
  let shipped: Shipped;
  let stale: string[] = [];
  const MODELLED_PSA = alignFileChapters('psa');
  const read = (dir: string, chapters: number[]): Map<number, Chapter> => {
    const out = new Map<number, Chapter>();
    for (const n of chapters) out.set(n, JSON.parse(readFileSync(join(dir, 'psa', `${n}.json`), 'utf8')) as Chapter);
    return out;
  };
  beforeAll(async () => {
    const a = mkdtempSync(join(tmpdir(), 'lampas-lxx-psa-a-'));
    const b = mkdtempSync(join(tmpdir(), 'lampas-lxx-psa-b-'));
    dirs.push(a, b);
    const log: string[] = [];
    await runShip(['--out', a, '--no-morpheus'], { rawDir: real.rawDir, alignDir: '', books: PSA, log: () => undefined });
    shipped = await runShip(['--out', b, '--no-morpheus'], { rawDir: real.rawDir, books: PSA, log: (l) => log.push(l) });
    base = read(a, MODELLED_PSA);
    withModel = read(b, MODELLED_PSA);
    stale = log.filter((l) => /model pass/.test(l) && /stale|kept|is no run of this chapter/.test(l));
  }, 10 * HOOK_TIMEOUT_MS);
  afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })), HOOK_TIMEOUT_MS);

  it('has a model file for the shipped chapters of Psalms from the first, in order and with no gap, and none of its runs is stale', () => {
    const psa = shipped.books.find((b) => b.code === 'psa')!;
    expect(MODELLED_PSA.length).toBeGreaterThan(0);
    expect(MODELLED_PSA).toEqual(psa.shipped.slice(0, MODELLED_PSA.length));
    expect(stale).toEqual([]);
  });

  // mw-u2w5klk.349.445: the second slice of the book, Psalms 37 to 59 as the ship ships them (41, 44 and 49 are not shipped)
  it('has a model file for every shipped psalm from 37 to 59', () => {
    const psa = shipped.books.find((b) => b.code === 'psa')!;
    const slice = psa.shipped.filter((n) => n >= 37 && n <= 59);
    expect(slice).toEqual([37, 38, 39, 40, 42, 43, 45, 46, 47, 48, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59]);
    expect(MODELLED_PSA).toEqual(expect.arrayContaining(slice));
  });

  it('leaves no remainder chunk in a chapter of the pass: every English chunk is aligned, the model\'s or one of the function words the aligner left', () => {
    for (const [n, chapter] of withModel) {
      for (const verse of chapter.verses) expect(verse.e.filter((c) => c.y === 'align?'), `Psa ${n}:${verse.n}`).toEqual([]);
    }
  });

  it('drops no word and no English: the chunks joined are Brenton\'s whole verse as the aligner had it, with the same Greek words and the same supplied words', () => {
    for (const [n, chapter] of withModel) {
      const was = base.get(n)!;
      expect(chapter.verses).toHaveLength(was.verses.length);
      chapter.verses.forEach((verse, i) => {
        const prior = was.verses[i];
        expect(joined(verse), `Psa ${n}:${verse.n}`).toBe(joined(prior));
        expect(verse.g.map((w) => w.t)).toEqual(prior.g.map((w) => w.t));
        const supplied = (v: Verse): number => v.e.reduce((a, c) => a + (c.s?.length ?? 0), 0);
        expect(supplied(verse)).toBe(supplied(prior));
        // a model chunk points at the verse's own Greek words only
        for (const c of verse.e) for (const k of c.g) expect(k, `Psa ${n}:${verse.n} ${c.t}`).toBeLessThan(verse.g.length);
      });
    }
  });

  it('settles more of the Greek: more words have English than the aligner alone gave, in every chapter', () => {
    const paired = (c: Chapter): number => c.verses.reduce((a, v) => a + v.g.filter((w) => w.e !== undefined).length, 0);
    for (const [n, chapter] of withModel) expect(paired(chapter), `Psa ${n}`).toBeGreaterThan(paired(base.get(n)!));
  });

  // mw-u2w5klk.349.208: Brenton's 33:16 ends 'The righteous cried, and the Lord listened to them,', the start of the Greek 33:18; his 16:3 ends 'I am purposed that my mouth shall not speak amiss.' (the Greek 16:4), his 16:8 holds
  // 'from those that resist your right hand:' (the end of the Greek 16:7) and his 33:19 'Lord' (the Greek 33:21): LXX2012_SPLITS stands each at its Greek verse, so a chunk points at the Greek words of that verse
  it('stands the English of a Brenton verse edge at the Greek verse it renders (Psalm 33:17 and 33:18, 16:3, 16:4, 16:7, 16:8)', () => {
    const chunk = (chapter: number, verse: number, text: RegExp): { t: string; g: number[] } => {
      const v = withModel.get(chapter)!.verses.find((x) => x.n === verse)!;
      const found = v.e.find((c) => text.test(c.t));
      expect(found, `Psa ${chapter}:${verse} ${text}`).toBeDefined();
      return found!;
    };
    const greek = (chapter: number, verse: number, i: number): string => withModel.get(chapter)!.verses.find((x) => x.n === verse)!.g[i].t;
    // 33:17 ends with its own English; the righteous who cried are the Greek 33:18's first words, the Lord who listened its fifth and sixth
    expect(withModel.get(33)!.verses.find((x) => x.n === 17)!.e.map((c) => c.t).join(' ')).not.toMatch(/righteous/);
    expect(greek(33, 18, chunk(33, 18, /^The righteous/).g[0])).toBe('οἱ');
    expect(chunk(33, 18, /^cried/).g).toEqual([0]);
    expect(chunk(33, 18, /^Lord$/).g.map((i) => greek(33, 18, i))).toEqual(['κύριος']);
    expect(chunk(33, 21, /^Lord$/).g.map((i) => greek(33, 21, i))).toEqual(['Κύριος']);
    expect(chunk(16, 4, /^I am purposed/).g).toEqual([]);
    expect(greek(16, 4, chunk(16, 4, /^that/).g[0])).toBe('ὅπως');
    expect(chunk(16, 7, /^resist/).g.map((i) => greek(16, 7, i))).toEqual(['ἀνθεστηκότων']);
    expect(withModel.get(16)!.verses.find((x) => x.n === 8)!.e.map((c) => c.t).join(' ')).not.toMatch(/resist/);
  });

  // mw-u2w5klk.349.430: a Psalm's title stands in Brenton's verse 1 whole, though Swete counts its second sentence as the Greek verse 2; LXX2012_SPLITS stands it there
  const verseOf = (chapter: number, n: number): Verse => withModel.get(chapter)!.verses.find((v) => v.n === n)!;
  const greekOf = (verse: Verse, word: string): string[] => verse.e.find((c) => c.t.split(/\s+/).includes(word))?.g.map((g) => verse.g[g].t) ?? [];

  it('stands the second sentence of the titles of Psalms 50, 51, 53 and 59 on the Greek verse 2, where its words are (mw-u2w5klk.349.430)', () => {
    for (const [psalm, starts, word, greekWord] of [
      [50, 'when Nathan', 'Nathan', 'Ναθὰν'],
      [51, 'when Doec', 'Abimelech.', 'Ἀβιμέλεχ·'],
      [53, 'when the Ziphites', 'Ziphites', 'Ζειφαίους·'],
      [59, 'when he had burned', 'Joab', 'Ἰωὰβ'],
    ] as const) {
      const at = verseOf(psalm, 2);
      expect(joined(at).startsWith(starts), `Psa ${psalm}:2 ${joined(at)}`).toBe(true);
      expect(greekOf(at, word), `Psa ${psalm}:2 ${word}`).toContain(greekWord);
      expect(joined(verseOf(psalm, 1))).not.toContain(starts);
    }
  });

  it('stands the Psalm verse edges of 37 to 59 at the Greek verse that holds them (mw-u2w5klk.349.430)', () => {
    for (const [psalm, verse, word, greekWord] of [
      [39, 11, 'righteousness.', 'δικαιοσύνην'],
      [43, 22, 'search', 'ἐκζητήσει'],
      [52, 6, 'afraid,', 'φοβηθήσονται'],
      [54, 12, 'unrighteousness', 'ἀδικία,'],
      [55, 8, 'God,', 'θεός,'],
      [58, 13, 'falsehood', 'ψεύδους'],
      [58, 13, 'denounced:', 'διαγγελήσονται'],
      [59, 9, 'Judas', 'Ἰούδας'],
    ] as const) expect(greekOf(verseOf(psalm, verse), word), `Psa ${psalm}:${verse} ${word}`).toContain(greekWord);
  });

  it('has no leftover of the verse-edge reason in the sidecar for 16:3, 16:8, 33:17 and 33:20', () => {
    const left = Object.values(readExpect('psa')!.chapters).flatMap((c) => (c.leftovers ?? []).map(([key]) => key));
    for (const word of ['16:3:amiss', '16:3:mouth', '16:3:speak', '16:8:hand', '16:8:resist', '16:8:right', '33:17:cried', '33:17:listened', '33:17:lord', '33:17:righteous', '33:18:delivered']) expect(left).not.toContain(word);
  });
});

// mw-u2w5klk.603: the head of this file denied Psalms any Morpheus cache while docs/lxx-align/psa.txt records one ('Morpheus mapping: <N>.'): the comment says what the file says
describe('The head of the Psalms real-data test', () => {
  it('does not claim a Morpheus cache that docs/lxx-align/psa.txt records is missing', () => {
    const report = readFileSync(join(__dirname, '../../docs/lxx-align/psa.txt'), 'utf8');
    const head = readFileSync(join(__dirname, 'lxx-align-choose-psa.test.ts'), 'utf8').split('\n').slice(0, 20).join('\n');
    if (/^Morpheus mapping: \d+\.$/m.test(report)) expect(head).not.toMatch(/no Morpheus cache any\w+/);
    else expect(head).not.toMatch(/Psalms has a Morpheus cache/);
  });
});

// mw-u2w5klk.853: Brenton's 30:16 (his USFM numbering, Swete's 30:17) begins 'and from them that persecute me.', the end of Swete's 30:16 (LXX2012_SPLITS stands it there), so 'persecute' has its Greek (καταδιωκόντων);
// the two words of 15:2 that remain ('need', 'goodness') have no Greek in Swete's verse, and the sidecar names no reason of a neighbouring verse.
describe('the Psalms: no verse-edge leftover in the sidecar', () => {
  it("names no reason that says the English renders the Greek of another verse, and says of the two words of 15:2 that they have no Greek in Swete's verse", () => {
    const expectPsa = readExpect('psa')!;
    expect(Object.keys(expectPsa.reasons).filter((k) => /other-verse|previous-verse|next-verse|greek-in-the/.test(k))).toEqual([]);
    const all = Object.values(expectPsa.chapters).flatMap((c) => c.leftovers ?? []);
    expect(all.some(([key]) => key === '30:17:persecute')).toBe(false);
    for (const key of ['15:2:need', '15:2:goodness']) {
      const why = all.find(([k]) => k === key)![1];
      expect(expectPsa.reasons[why], key).toMatch(/no Greek/);
    }
  });
});
