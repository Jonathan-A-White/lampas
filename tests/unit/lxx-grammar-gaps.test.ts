// tests/unit/lxx-grammar-gaps.test.ts — npm run lxx:grammar-gaps (scripts/lxx/grammar-gaps.ts, mw-u2w5klk.277): every parsing code of the shipped Septuagint run through the
// paradigm tables (tableFor) and the grammar ideas, the gaps written to docs/lxx-grammar-gaps.md. A fixture of ten codes, among them the optative V-AAO-1S and
// the vocative of the article T-VSM, which the New Testament has hardly any of and the tables hold no cell for.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { codeGaps, collectCodes, gapsMarkdown, ideaNeeds, lexiconGaps, runGrammarGaps, type ShippedChapter } from '../../scripts/lxx/grammar-gaps';
import { OLD_TESTAMENT } from '../../scripts/lxx/report';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';
import { putCache } from '../support/morpheus-cache';

/** How often each file of the New Testament's data (public/data) was read by this file's process, the scripts it imports included (mw-u2w5klk.349.476). */
const testamentReads = vi.hoisted(() => new Map<string, number>());
vi.mock('node:fs', async (importOriginal) => {
  const real = await importOriginal<typeof import('node:fs')>();
  const readFileSync = ((...args: Parameters<typeof real.readFileSync>) => {
    const path = String(args[0]);
    if (path.startsWith(['public', 'data', ''].join(sep))) testamentReads.set(path, (testamentReads.get(path) ?? 0) + 1);
    return real.readFileSync(...args);
  }) as typeof real.readFileSync;
  return { ...real, default: { ...real, readFileSync }, readFileSync };
});

const word = (t: string, l: string, p: string) => ({ t, l, p });

/** Ten codes in two verses of a made-up chapter of Genesis (Swete's book code, the Greek chapter number). */
const CHAPTER: ShippedChapter = {
  code: 'gen',
  chapter: 1,
  verses: [
    { n: 1, g: [word('λύσαιμι', 'λύω', 'V-AAO-1S'), word('ὦ', 'ὁ', 'T-VSM'), word('ἔλυσεν', 'λύω', 'V-AAI-3S'), word('λόγος', 'λόγος', 'N-NSM'), word('ἀγαθός', 'ἀγαθός', 'A-NSM')] },
    { n: 2, g: [word('λύων', 'λύω', 'V-PAP-NSM'), word('ἐν', 'ἐν', 'PREP'), word('καί', 'καί', 'CONJ'), word('λαβών', 'λαμβάνω', 'V-2AAP-NSM'), word('ὁ', 'ὁ', 'T-NSM'), word('ἔλυσαν', 'λύω', 'V-AAI-3S')] },
  ],
};
const NEW_TESTAMENT = new Set(['V-AAI-3S', 'N-NSM', 'A-NSM', 'V-PAP-NSM', 'PREP', 'CONJ', 'V-2AAP-NSM', 'T-NSM', 'V-AAO-1S']);

describe('the Septuagint grammar check', () => {
  const figures = collectCodes([CHAPTER]);

  it('counts each code with its first word and verse as the example', () => {
    expect(figures.size).toBe(10);
    expect(figures.get('V-AAI-3S')).toMatchObject({ count: 2, example: { t: 'ἔλυσεν', l: 'λύω', ref: 'Gen 1:1' } });
    expect(figures.get('T-VSM')).toMatchObject({ count: 1, example: { t: 'ὦ', ref: 'Gen 1:1' } });
  });

  const gaps = codeGaps(figures, NEW_TESTAMENT);
  const of = (code: string) => gaps.find((g) => g.code === code);

  it('finds the optative has a table but no cell for it', () => {
    expect(of('V-AAO-1S')).toMatchObject({ kind: 'no-cell', table: 'future-and-aorist', missing: ['mood-optative'], mood: 'optative', pos: 'verb', septuagintOnly: false });
  });

  it('finds the vocative of the article has a table but no cell for it', () => {
    expect(of('T-VSM')).toMatchObject({ kind: 'no-cell', table: 'article', missing: ['case-vocative'], septuagintOnly: true });
  });

  it('finds a code with no table at all, and names the indeclinables', () => {
    expect(of('PREP')).toMatchObject({ kind: 'no-table', indeclinable: true });
    expect(of('CONJ')).toMatchObject({ kind: 'no-table', indeclinable: true });
  });

  it('leaves the codes a table holds out of the gaps', () => {
    for (const code of ['V-AAI-3S', 'N-NSM', 'A-NSM', 'V-PAP-NSM', 'T-NSM']) expect(of(code)).toBeUndefined();
  });

  it('finds the lemmas with no lexicon entry, or a blank one', () => {
    const lexicon = { λύω: { g: 'loose', d: 'λύω', s: 'G3089' }, ὁ: { g: '', d: '', s: '' }, ἀγαθός: { g: 'good', d: 'x', s: 'G18' }, λόγος: { g: 'word', d: 'x', s: 'G3056' } };
    const found = lexiconGaps(figures, lexicon);
    expect(found.missing.map((m) => m.lemma)).toEqual(['ἐν', 'καί', 'λαμβάνω']);
    expect(found.blank.map((m) => m.lemma)).toEqual(['ὁ']);
    expect(found.missing[0]).toMatchObject({ example: { t: 'ἐν', ref: 'Gen 1:2' } });
  });

  it('finds the ideas the forms need that no table or reading lesson teaches', () => {
    const ideas = ideaNeeds(figures, NEW_TESTAMENT);
    const optative = ideas.find((i) => i.id === 'mood-optative');
    expect(optative).toMatchObject({ tables: 0, readInLesson: false, words: 1 });
    expect(ideas.find((i) => i.id === 'case-vocative')).toMatchObject({ readInLesson: false });
  });

  it('writes the markdown: the codes grouped by mood and part of speech, the lemmas, the ideas', () => {
    const text = gapsMarkdown({ figures, codes: gaps, lexicon: lexiconGaps(figures, {}), ideas: ideaNeeds(figures, NEW_TESTAMENT), source: 'dist/data-lxx' });
    expect(text).toContain('# Septuagint grammar gaps');
    expect(text).toContain('V-AAO-1S');
    expect(text).toContain('mood-optative');
    expect(text).toMatch(/optative/i);
    expect(text).toContain('T-VSM');
    expect(text).toContain('ὦ (ὁ) Gen 1:1');
    expect(text).toContain('Lemmas with no lexicon entry');
    expect(text).toContain('Ideas the Septuagint needs');
    // a second run on the same inputs writes the same bytes
    expect(gapsMarkdown({ figures, codes: gaps, lexicon: lexiconGaps(figures, {}), ideas: ideaNeeds(figures, NEW_TESTAMENT), source: 'dist/data-lxx' })).toBe(text);
  });
});

// mw-u2w5klk.349.79: the doc is written from the shipped chapters, and which chapters ship depends on which books have a Morpheus cache (a worktree borrows the Laptop's, lxx:link),
// so it records the books derived without one and refuses a host whose list is another (--force writes anyway), as lxx:report does (mw-u2w5klk.349.52)
describe('the Morpheus caches the grammar-gaps doc was written from', () => {
  const dirs: string[] = [];
  const tmp = (): string => {
    const dir = mkdtempSync(join(tmpdir(), 'lxx-gaps-'));
    dirs.push(dir);
    return dir;
  };
  afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })), HOOK_TIMEOUT_MS);
  const shipped = (): string => {
    const dir = tmp();
    mkdirSync(join(dir, 'gen'));
    writeFileSync(join(dir, 'index.json'), JSON.stringify({ books: [{ code: 'gen', chapters: 1 }] }));
    writeFileSync(join(dir, 'gen', '1.json'), JSON.stringify(CHAPTER));
    return dir;
  };
  const ALL = OLD_TESTAMENT.map(([c]) => c.toLowerCase());
  /** a Morpheus folder with a cache for each book of the list */
  const caches = (books: readonly string[]): string => {
    const dir = tmp();
    for (const code of books) putCache(dir, code);
    return dir;
  };
  /** a Swete file holding one word in the first verse of each of these books (code: 'Gen'), the books the doc is asked of */
  const swete = (codes: readonly string[]): { versification: string; words: string } => ({
    versification: codes.map((c, i) => `${i + 1}\t${c[0].toUpperCase()}${c.slice(1)}.1:1`).join('\n'),
    words: codes.map((_, i) => `${i + 1}\tΛΟΓΟΣ`).join('\n'),
  });
  const run = (dir: string, out: string, morpheusDir: string, extra: string[] = [], books: readonly string[] = ALL) => runGrammarGaps(['--dir', dir, '--out', out, ...extra], { morpheusDir, input: swete(books) });
  const without = (books: readonly string[]): string => `Derived without a Morpheus cache: ${[...books].sort().join(', ') || 'none'}.`;

  it('records the books it had no cache for, or none', () => {
    const dir = shipped();
    const none = join(tmp(), 'gaps.md');
    run(dir, none, caches(ALL));
    expect(readFileSync(none, 'utf8')).toContain('Derived without a Morpheus cache: none.');
    const all = join(tmp(), 'gaps.md');
    run(dir, all, tmp());
    expect(readFileSync(all, 'utf8')).toContain(without(ALL));
  });

  // mw-u2w5klk.349.476: read anew on each run, public/data's 120 MB made this file outrun its 40 s on a loaded host
  it('reads each chapter of the New Testament once, however many runs a process makes', () => {
    const dir = shipped();
    run(dir, join(tmp(), 'gaps.md'), tmp());
    run(dir, join(tmp(), 'gaps.md'), tmp());
    expect(testamentReads.size).toBeGreaterThan(0);
    expect(Math.max(...testamentReads.values())).toBe(1);
  });

  it('leaves the doc as it is, naming both lists and --force, on a host with fewer caches than it was written with', () => {
    const dir = shipped();
    const out = join(tmp(), 'gaps.md');
    run(dir, out, caches(ALL));
    const before = readFileSync(out, 'utf8');
    expect(() => run(dir, out, caches(ALL.filter((c) => c !== 'gen')))).toThrow(/without a Morpheus cache: none.*without a cache for: gen.*--force/s);
    expect(readFileSync(out, 'utf8')).toBe(before);
  });

  it('writes over a doc written without caches the host now has; a second run on the same caches changes nothing', () => {
    const dir = shipped();
    const out = join(tmp(), 'gaps.md');
    run(dir, out, tmp());
    expect(readFileSync(out, 'utf8')).toContain(without(ALL));
    expect(run(dir, out, caches(ALL)).changed).toBe(true);
    const written = readFileSync(out, 'utf8');
    expect(written).toContain('Derived without a Morpheus cache: none.');
    expect(run(dir, out, caches(ALL)).changed).toBe(false);
    expect(readFileSync(out, 'utf8')).toBe(written);
  });

  // mw-u2w5klk.961: the list is every book of Swete's file that has words (the 60), not the Old Testament's 39 only
  it('names a book of the other 21 (wis) that Swete\'s file holds and the Morpheus folder has no cache for', () => {
    const dir = shipped();
    const out = join(tmp(), 'gaps.md');
    run(dir, out, caches(ALL), [], [...ALL, 'wis']);
    expect(readFileSync(out, 'utf8')).toContain(without(['wis']));
    const all = join(tmp(), 'gaps.md');
    run(dir, all, caches([...ALL, 'wis']), [], [...ALL, 'wis']);
    expect(readFileSync(all, 'utf8')).toContain('Derived without a Morpheus cache: none.');
  });

  it('--force writes a host with fewer caches anyway and records its list', () => {
    const dir = shipped();
    const out = join(tmp(), 'gaps.md');
    run(dir, out, caches(ALL));
    run(dir, out, caches(ALL.filter((c) => c !== 'gen')), ['--force']);
    expect(readFileSync(out, 'utf8')).toContain('Derived without a Morpheus cache: gen.');
  });
});

describe('the committed docs/lxx-grammar-gaps.md (mw-u2w5klk.349.227)', () => {
  // mw-u2w5klk.349.211 stopped the shipped Septuagint giving S- (the possessive adjective) to a genitive of the personal pronoun; a doc written before it listed
  // S-1SGSN with ἐμοῦ (ἐγώ) as its example. A code's example names the lemma it is found with, so a pronoun lemma in an S- row means the doc is from an older ship.
  const PRONOUNS = ['ἐγώ', 'σύ', 'ἡμεῖς', 'ὑμεῖς'];
  it('has no S- row whose example word is a form of the personal pronoun', () => {
    const rows = readFileSync(join('docs', 'lxx-grammar-gaps.md'), 'utf8')
      .split('\n')
      .filter((line) => line.startsWith('| S-'))
      .filter((line) => PRONOUNS.some((lemma) => line.includes(`(${lemma})`)));
    expect(rows).toEqual([]);
  });
});
