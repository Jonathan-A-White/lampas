// The table of Martyn Lloyd-Jones's published series (mw-qtu3zvz.280.22, docs/sermons.md 'The MLJ series table'): a hand-made list from outside the Trust's site (Wikipedia, CC BY-SA 4.0),
// so the Sermons sheet's MLJ row can say 'Likely' on a chapter a published series covers. Every entry names a source address that states its range; nothing is read from mljtrust.org.
// Beside it, the 'possible' list (mw-qtu3zvz.280.25, docs/sermons.md 'The MLJ possible list'): chapters a model judges he preached, each with a one-line basis and no source, so the row says 'Possibly',
// never 'Likely'. A chapter is in one list or the other, never both.
import { describe, expect, it } from 'vitest';
import { bookOf } from '../../src/data/books';
import { MLJ_POSSIBLE, MLJ_SERIES, mljPossibleFor, mljSeriesFor } from '../../src/sermons/mljSeries';

describe('the table', () => {
  it('is not empty', () => {
    expect(MLJ_SERIES.length).toBeGreaterThan(20);
  });

  it('gives every entry a title and an https source address that is not the Trust\'s own site', () => {
    for (const s of MLJ_SERIES) {
      expect(s.title.trim(), JSON.stringify(s)).not.toBe('');
      expect(s.source, s.title).toMatch(/^https:\/\//);
      expect(s.source, s.title).not.toMatch(/mljtrust\.org/);
    }
  });

  it('names a real book and chapters inside that book, from at or below to', () => {
    for (const s of MLJ_SERIES) {
      const book = bookOf(s.book);
      expect(book, `${s.title}: ${s.book}`).toBeDefined();
      expect(s.from, s.title).toBeGreaterThanOrEqual(1);
      expect(s.to, s.title).toBeGreaterThanOrEqual(s.from);
      expect(s.to, s.title).toBeLessThanOrEqual(book?.chapters ?? 0);
    }
  });
});

describe('mljSeriesFor', () => {
  it('covers Romans 8, Ephesians 6 and Matthew 5', () => {
    expect(mljSeriesFor({ book: 'rom', chapter: 8 })?.book).toBe('rom');
    expect(mljSeriesFor({ book: 'eph', chapter: 6 })?.book).toBe('eph');
    expect(mljSeriesFor({ book: 'mat', chapter: 5 })?.title).toMatch(/Sermon on the Mount/);
  });

  it('covers Hebrews 11, on the strength of two sermons found by hand (mw-qtu3zvz.280.30)', () => {
    expect(mljPossibleFor({ book: 'heb', chapter: 11 })?.basis).toMatch(/Hebrews 11/);
  });

  it('is the chapter\'s, whatever verses are held', () => {
    expect(mljSeriesFor({ book: 'rom', chapter: 8, from: 28, to: 30 })).toEqual(mljSeriesFor({ book: 'rom', chapter: 8 }));
  });

  it('says nothing of a chapter no listed series covers: 1 Samuel 17 and Romans 9', () => {
    expect(mljSeriesFor({ book: '1sa', chapter: 17 })).toBeUndefined();
    expect(mljSeriesFor({ book: 'rom', chapter: 9 })).toBeUndefined();
  });
});

describe('the possible list', () => {
  /** Every chapter the list names, as 'book chapter'. */
  const chapters = (): string[] => MLJ_POSSIBLE.flatMap((p) => Array.from({ length: p.to - p.from + 1 }, (_, i) => `${p.book} ${p.from + i}`));

  it('is not empty', () => {
    expect(MLJ_POSSIBLE.length).toBeGreaterThan(20);
  });

  it('names a real book and chapters inside that book, from at or below to', () => {
    for (const p of MLJ_POSSIBLE) {
      const book = bookOf(p.book);
      expect(book, `${p.basis}: ${p.book}`).toBeDefined();
      expect(p.from, p.basis).toBeGreaterThanOrEqual(1);
      expect(p.to, p.basis).toBeGreaterThanOrEqual(p.from);
      expect(p.to, p.basis).toBeLessThanOrEqual(book?.chapters ?? 0);
    }
  });

  it('gives every entry a basis: one line, not empty, short enough for the row, and no claim of a source', () => {
    for (const p of MLJ_POSSIBLE) {
      expect(p.basis.trim(), JSON.stringify(p)).not.toBe('');
      expect(p.basis, p.basis).toBe(p.basis.trim());
      expect(p.basis, p.basis).not.toMatch(/\n/);
      expect(p.basis.length, p.basis).toBeLessThanOrEqual(90);
      expect(p.basis, p.basis).not.toMatch(/likely|https?:|mljtrust/i);
      expect(p, p.basis).not.toHaveProperty('source');
    }
  });

  it('holds no chapter that is also likely: a chapter a published series covers is not in it', () => {
    for (const p of MLJ_POSSIBLE) {
      for (let chapter = p.from; chapter <= p.to; chapter += 1) {
        expect(mljSeriesFor({ book: p.book, chapter }), `${p.book} ${chapter} is both likely and possible`).toBeUndefined();
      }
    }
  });

  it('names no chapter twice', () => {
    const all = chapters();
    expect(all.filter((c, i) => all.indexOf(c) !== i)).toEqual([]);
  });
});

describe('mljPossibleFor', () => {
  it('covers Romans 9, 1 John 1 and John 3, each with its basis', () => {
    expect(mljPossibleFor({ book: 'rom', chapter: 9 })?.basis).toMatch(/Romans/);
    expect(mljPossibleFor({ book: '1jn', chapter: 1 })?.basis).toMatch(/1 John/);
    expect(mljPossibleFor({ book: 'jhn', chapter: 3 })?.basis).toMatch(/John/);
  });

  it('is the chapter\'s, whatever verses are held', () => {
    expect(mljPossibleFor({ book: 'jhn', chapter: 3, from: 16, to: 17 })).toEqual(mljPossibleFor({ book: 'jhn', chapter: 3 }));
  });

  it('says nothing of a likely chapter (Romans 8, John 4) nor of one in neither list (1 Samuel 17)', () => {
    expect(mljPossibleFor({ book: 'rom', chapter: 8 })).toBeUndefined();
    expect(mljPossibleFor({ book: 'jhn', chapter: 4 })).toBeUndefined();
    expect(mljPossibleFor({ book: '1sa', chapter: 17 })).toBeUndefined();
  });
});
