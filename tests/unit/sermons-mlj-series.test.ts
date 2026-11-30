// The table of Martyn Lloyd-Jones's published series (mw-qtu3zvz.280.22, docs/sermons.md 'The MLJ series table'): a hand-made list from outside the Trust's site (Wikipedia, CC BY-SA 4.0),
// so the Sermons sheet's MLJ row can say 'Likely' on a chapter a published series covers. Every entry names a source address that states its range; nothing is read from mljtrust.org.
import { describe, expect, it } from 'vitest';
import { bookOf } from '../../src/data/books';
import { MLJ_SERIES, mljSeriesFor } from '../../src/sermons/mljSeries';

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

  it('is the chapter\'s, whatever verses are held', () => {
    expect(mljSeriesFor({ book: 'rom', chapter: 8, from: 28, to: 30 })).toEqual(mljSeriesFor({ book: 'rom', chapter: 8 }));
  });

  it('says nothing of a chapter no listed series covers: 1 Samuel 17 and Romans 9', () => {
    expect(mljSeriesFor({ book: '1sa', chapter: 17 })).toBeUndefined();
    expect(mljSeriesFor({ book: 'rom', chapter: 9 })).toBeUndefined();
  });
});
