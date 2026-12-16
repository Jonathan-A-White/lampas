// The cross-references as committed (public/xrefs/, npm run xrefs:build, mw-fnvjof.17.427; docs/data.md 'Cross-references'): an index naming the source, its
// tag and a fingerprint a book, a file for each of the 66 books, every verse a verse of public/data, every place cutting its verse's English to its phrase,
// the share of phrases placed, and the sizes the design holds the data to.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { attribution, plainText } from '../../src/attribution';
import { CANON } from '../../src/data/canon';
import { fingerprintOf, readChapterRuns, type XrefBookFile, type XrefIndex } from '../../scripts/xrefs/build';
import { cut } from '../../scripts/xrefs/place';

const DIR = 'public/xrefs';
const index = JSON.parse(readFileSync(join(DIR, 'index.json'), 'utf8')) as XrefIndex;
const chapter = readChapterRuns('public/data');
const files = new Map(CANON.map((b) => [b.code, readFileSync(join(DIR, `${b.code}.json`), 'utf8')]));
const books = new Map([...files].map(([code, text]) => [code, JSON.parse(text) as XrefBookFile]));

describe('public/xrefs as committed', () => {
  it('has an index naming the source, the tag v2.3 and a fingerprint for each of the 66 books, and each book’s file', () => {
    expect(index.source).toMatch(/CrossReferences\.org/);
    expect(index.tag).toBe('v2.3');
    expect(index.votes.source).toBe('OpenBible.info');
    expect(Object.keys(index.books)).toEqual(CANON.map((b) => b.code));
    for (const [code, text] of files) expect(index.books[code], code).toBe(fingerprintOf(text));
    expect(readdirSync(DIR).sort()).toEqual(['index.json', ...CANON.map((b) => `${b.code}.json`)].sort());
  });

  it('has only verses of public/data, both those with groups and those referred to', () => {
    const missing: string[] = [];
    const has = (code: string, ch: number, v: number): boolean => chapter(code, ch)?.has(v) ?? false;
    for (const [code, file] of books) {
      for (const [ch, verses] of Object.entries(file)) {
        for (const [v, groups] of Object.entries(verses)) {
          if (!has(code, Number(ch), Number(v))) missing.push(`${code} ${ch}:${v}`);
          expect(groups.length, `${code} ${ch}:${v}`).toBeGreaterThan(0);
          for (const g of groups) {
            expect(g.r.length, `${code} ${ch}:${v}`).toBeGreaterThan(0);
            for (const [book, c, from, to = from] of g.r) {
              const target = CANON[book]?.code ?? '?';
              if (!has(target, c, from) || !has(target, c, to) || to < from) missing.push(`${code} ${ch}:${v} -> ${target} ${c}:${from}-${to}`);
            }
          }
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it('has every place cutting its verse’s English to its phrase, groups in the order they stand, and a fold only over 12', () => {
    const wrong: string[] = [];
    for (const [code, file] of books) {
      for (const [ch, verses] of Object.entries(file)) {
        for (const [v, groups] of Object.entries(verses)) {
          const runs = chapter(code, Number(ch))!.get(Number(v))!;
          let last = -1;
          for (const g of groups) {
            if (g.more) expect(g.r.length - g.more.length, `${code} ${ch}:${v}`).toBe(12);
            if (!g.at) {
              if (last >= 0) wrong.push(`${code} ${ch}:${v}: a group with no place after one with a place`);
              continue;
            }
            if (cut(runs, g.at) !== g.p) wrong.push(`${code} ${ch}:${v}: '${cut(runs, g.at)}' is not '${g.p}'`);
            const start = runs.slice(0, g.at[0]).reduce((n, r) => n + r.t.length + 1, 0) + g.at[1];
            if (start < last) wrong.push(`${code} ${ch}:${v}: '${g.p}' stands before the group above it`);
            last = start;
          }
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it('places at least 99% of the Old Testament’s phrases and 96% of the New Testament’s', () => {
    const count = (codes: readonly string[]) => {
      let all = 0;
      let placed = 0;
      for (const code of codes) {
        for (const verses of Object.values(books.get(code)!)) {
          for (const groups of Object.values(verses)) {
            for (const g of groups) {
              all++;
              if (g.at) placed++;
            }
          }
        }
      }
      return placed / all;
    };
    expect(count(CANON.filter((b) => b.lang === 'hbo').map((b) => b.code))).toBeGreaterThanOrEqual(0.99);
    expect(count(CANON.filter((b) => b.lang === 'grc').map((b) => b.code))).toBeGreaterThanOrEqual(0.96);
  });

  it('weighs under 7,500,000 bytes in all, no file over 650,000', () => {
    const sizes = readdirSync(DIR).map((name) => ({ name, size: statSync(join(DIR, name)).size }));
    expect(sizes.reduce((n, f) => n + f.size, 0)).toBeLessThan(7_500_000);
    expect(sizes.filter((f) => f.size > 650_000)).toEqual([]);
  });
});

describe('the cross-references are credited (ATTRIBUTION.md, shown on About)', () => {
  const entries = attribution.entries.map(plainText);
  it('names CrossReferences.org, its licence, the Treasury of Scripture Knowledge as its root and its changes', () => {
    const entry = entries.find((e) => e.startsWith('CrossReferences.org'));
    expect(entry).toMatch(/CC BY 4\.0/);
    expect(entry).toMatch(/Treasury of Scripture Knowledge/);
    expect(entry).toMatch(/Changes: /);
  });
  it('names OpenBible.info’s cross-references, its licence and the votes', () => {
    const entry = entries.find((e) => e.startsWith('OpenBible.info cross-references'));
    expect(entry).toMatch(/CC BY/);
    expect(entry).toMatch(/votes/);
  });
});
