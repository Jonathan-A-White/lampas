// tests/unit/lxx-align-choose-list-chapters.test.ts — `lxx:align-choose --list` takes several chapters of one book in one run (story mw-u2w5klk.880): 6,8 or 1-3 or none for
// every shipped chapter. The ship (which derives and aligns, ~650 MB) is faked, so the test counts how often it is asked: once a run, however many chapters.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Chapter, GreekWord } from '../../src/data/chapter';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';
import { putCache } from '../support/morpheus-cache';

const word = (t: string, tr: string, l: string, p: string, e?: number): GreekWord => ({ t, tr, s: '', l, p, y: '2', c: 0.9, ...(e === undefined ? {} : { e }) });
const chapter = (n: number): Chapter =>
  ({
    book: 'Joshua',
    code: 'jos',
    chapter: n,
    verses: [
      { n: 1, g: [word('Σάρρας', 'sarras', 'Σάρρα', 'N-GSF')], e: [{ t: `of Sarah ${n}`, g: [], y: 'align?' }] },
      // Jeremiah 2:11 as the aligner leaves it: 'they' holds the genitive αὐτῶν by place, and the 'their' that renders it is a remainder (settlePronouns lets the 'they' go: it is no genitive)
      {
        n: 2,
        g: [word('θεοὺς', 'theous', 'θεός', 'N-APM', 0), word('αὐτῶν,', 'autōn', 'αὐτός', 'P-GPM', 2)],
        e: [
          { t: 'gods,', g: [0], c: 0.85, y: 'align' },
          { t: 'their', g: [], y: 'align?' },
          { t: 'they', g: [1], c: 0.5, y: 'align' },
        ],
      },
    ],
  }) as unknown as Chapter;

const SHIPPED = [1, 2, 3, 6, 8];
const asked: string[][] = [];
vi.mock('../../scripts/lxx/ship', () => ({
  runShip: async (argv: readonly string[]) => {
    asked.push([...argv]);
    const dir = argv[argv.indexOf('--out') + 1];
    mkdirSync(join(dir, 'jos'), { recursive: true });
    for (const n of SHIPPED) writeFileSync(join(dir, 'jos', `${n}.json`), JSON.stringify(chapter(n)));
  },
}));

let work = '';
let morpheusDir = '';
beforeEach(() => {
  asked.length = 0;
  work = mkdtempSync(join(tmpdir(), 'lampas-lxx-list-chapters-'));
  morpheusDir = join(work, 'morpheus');
  mkdirSync(morpheusDir, { recursive: true });
  putCache(morpheusDir, 'jos');
});
afterEach(() => rmSync(work, { recursive: true, force: true }), HOOK_TIMEOUT_MS);

const list = async (chapters: string[]): Promise<string[]> => {
  const { runAlignChoose } = await import('../../scripts/lxx/align-choose');
  const printed: string[] = [];
  await runAlignChoose(['--list', '--book', 'jos', ...chapters], { outDir: work, ship: { morpheusDir }, print: (t) => printed.push(t) });
  return printed;
};

describe('lxx:align-choose --list over several chapters in one process', () => {
  it('prints --chapter 6,8 as the two one-chapter runs, in order, each under its chapter heading, and asks the ship once', async () => {
    const one6 = await list(['--chapter', '6']);
    const one8 = await list(['--chapter', '8']);
    expect(asked).toHaveLength(2);
    asked.length = 0;
    const both = await list(['--chapter', '6,8']);
    expect(asked).toHaveLength(1);
    expect(both).toEqual(['== Jos 6 ==', ...one6, '== Jos 8 ==', ...one8]);
    expect(both.join('\n')).toContain('of Sarah 6');
    expect(both.join('\n')).toContain('of Sarah 8');
  });

  it('does not list as having no English a Greek pronoun the aligner holds on an English pronoun the ship lets go (Jeremiah 2:11 αὐτῶν): --from refuses a run line that gives it', async () => {
    const [one] = await list(['--chapter', '6']);
    const verse2 = one.split('\n').slice(one.split('\n').findIndex((l) => l === 'Jos.6:2'));
    const free = verse2.find((l) => l.startsWith('  no English yet:'));
    expect(free).toBe('  no English yet: (none)');
    expect(verse2.find((l) => l.startsWith('  Greek:'))).not.toMatch(/αὐτῶν,\*/);
    expect(verse2.join('\n')).toMatch(/held by an English pronoun the ship settles: 1 αὐτός P-GPM/);
  });

  it('prints one chapter as it always did, with no heading', async () => {
    const one = await list(['--chapter', '6']);
    expect(one).toHaveLength(1);
    expect(one[0]).toMatch(/^Jos\.6:1\n {2}Greek: /);
  });

  it('reads a range, and a list that mixes ranges and numbers, and lists each chapter once, in order', async () => {
    const range = await list(['--chapter', '1-3']);
    expect(range.filter((t) => t.startsWith('== '))).toEqual(['== Jos 1 ==', '== Jos 2 ==', '== Jos 3 ==']);
    const mixed = await list(['--chapter', '8,1-2,2,6']);
    expect(mixed.filter((t) => t.startsWith('== '))).toEqual(['== Jos 1 ==', '== Jos 2 ==', '== Jos 6 ==', '== Jos 8 ==']);
    expect(asked).toHaveLength(2);
  });

  it('with no --chapter lists every shipped chapter of the book', async () => {
    const all = await list([]);
    expect(all.filter((t) => t.startsWith('== '))).toEqual(SHIPPED.map((n) => `== Jos ${n} ==`));
    expect(asked).toHaveLength(1);
  });

  it('refuses a chapter that is not shipped, naming it, and prints nothing', async () => {
    const { runAlignChoose } = await import('../../scripts/lxx/align-choose');
    const printed: string[] = [];
    await expect(runAlignChoose(['--list', '--book', 'jos', '--chapter', '1-3,7,9'], { outDir: work, ship: { morpheusDir }, print: (t) => printed.push(t) })).rejects.toThrow(/jos 7, 9 (is|are) not shipped/);
    expect(printed).toEqual([]);
  });

  it('refuses a malformed chapter list, and a list for --from, as usage', async () => {
    const { parseAlignChooseArgs } = await import('../../scripts/lxx/align-choose');
    for (const bad of ['0', '3-1', '1-', '1,,2', 'a', '1-2-3', '2.5', '1,']) expect(() => parseAlignChooseArgs(['--list', '--book', 'jos', '--chapter', bad]), bad).toThrow(/usage/);
    expect(() => parseAlignChooseArgs(['--book', 'jos', '--chapter', '1,2', '--from', 'x.txt'])).toThrow(/usage/);
    expect(() => parseAlignChooseArgs(['--book', 'jos', '--chapter', '1-2', '--from', 'x.txt'])).toThrow(/usage/);
    expect(() => parseAlignChooseArgs(['--book', 'jos', '--from', 'x.txt'])).toThrow(/usage/);
    expect(parseAlignChooseArgs(['--list', '--book', 'jos', '--chapter', '1-3,6'])).toMatchObject({ chapters: [1, 2, 3, 6], list: true });
    expect(parseAlignChooseArgs(['--list', '--book', 'jos'])).toMatchObject({ chapters: [], list: true });
  });
});
