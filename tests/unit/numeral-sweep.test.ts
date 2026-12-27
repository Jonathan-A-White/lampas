import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { Chapter } from '../../src/data/chapter';
import { runSweep, sweepChapter, sweepMarkdown } from '../../scripts/numeral-sweep';

/** How often each file of public/data was read by this file's process, the script it imports included (mw-u2w5klk.349.478). */
const dataReads = vi.hoisted(() => new Map<string, number>());
vi.mock('node:fs', async (importOriginal) => {
  const real = await importOriginal<typeof import('node:fs')>();
  const readFileSync = ((...args: Parameters<typeof real.readFileSync>) => {
    const path = String(args[0]);
    if (path.startsWith(['public', 'data', ''].join(sep))) dataReads.set(path, (dataReads.get(path) ?? 0) + 1);
    return real.readFileSync(...args);
  }) as typeof real.readFileSync;
  return { ...real, default: { ...real, readFileSync }, readFileSync };
});

const chapterOf = (code: string, n: number): Chapter => JSON.parse(readFileSync(`public/data/${code}/${n}.json`, 'utf8')) as Chapter;

describe('the numeral sweep', () => {
  it('Genesis 14:14 is a phrase of 318 that its English says, John 21:11 one of 153', () => {
    const gen = sweepChapter('gen', chapterOf('gen', 14)).filter((f) => f.ref === 'gen 14:14');
    expect(gen).toHaveLength(1);
    expect(gen[0]).toMatchObject({ sum: 318, line: '8 + 10 + 300 = 318', status: 'match', language: 'hbo' });
    const jhn = sweepChapter('jhn', chapterOf('jhn', 21)).filter((f) => f.ref === 'jhn 21:11');
    expect(jhn[0]).toMatchObject({ sum: 153, status: 'match', language: 'grc' });
  });

  it('a phrase whose English says another number is a mismatch, and the document lists it', () => {
    const figures = sweepChapter('gen', chapterOf('gen', 5));
    const split = figures.find((f) => f.ref === 'gen 5:5')!;
    expect(split.status).toBe('mismatch');
    const text = sweepMarkdown({ sources: [{ name: 'Hebrew Old Testament', chapters: 1, figures }] });
    expect(text).toContain('## Mismatches');
    expect(text).toContain('| gen 5:5 |');
  });

  it('writes the document, and a second run on the same files writes the same bytes', () => {
    const out = join(mkdtempSync(join(tmpdir(), 'numeral-sweep-')), 'sweep.md');
    const none = join(tmpdir(), 'numeral-sweep-no-lxx');
    dataReads.clear();
    const first = runSweep(['--out', out, '--lxx', none]);
    // every chapter of public/data is read and parsed once by a run, the count of the Hebrew ones included
    expect(dataReads.size).toBe(1189);
    expect([...dataReads].filter(([, times]) => times !== 1)).toEqual([]);
    expect(first.changed).toBe(true);
    const second = runSweep(['--out', out, '--lxx', none]);
    expect(second.changed).toBe(false);
    expect(readFileSync(out, 'utf8')).toContain('# Numeral sweep');
    expect(first.sweep.sources.map((s) => s.name)).toEqual(['Hebrew Old Testament', 'Greek New Testament', 'Septuagint (no shipped chapter found)']);
  });
});
