// The Tanakh's seams (mw-fnvjof.17.376): where the three parts, and the Old Testament and the New, are stitched together in the Jewish order, each with a one-line note.
import { describe, expect, it } from 'vitest';
import { bookOf } from '../../src/data/books';
import { SEAMS, seamAt, seamsOfBook } from '../../src/data/canonOrder';

describe('the seams', () => {
  it('are the three joins of his slide: Deut 34 | Josh 1, Mal 4 | Ps 1-2, 2 Chr 35-36 | Matt 1', () => {
    expect(SEAMS.map((s) => [s.before.code, s.before.chapters, s.after.code, s.after.chapters])).toEqual([
      ['deu', [34], 'jos', [1]],
      ['mal', [4], 'psa', [1, 2]],
      ['2ch', [35, 36], 'mat', [1]],
    ]);
  });

  it('name chapters their books really have', () => {
    for (const s of SEAMS) for (const side of [s.before, s.after]) for (const n of side.chapters) expect(n).toBeLessThanOrEqual(bookOf(side.code)!.chapters);
  });

  it('seamAt finds the seam a chapter is in, either side, and nothing for any other chapter', () => {
    expect(seamAt('deu', 34)?.id).toBe('torah-neviim');
    expect(seamAt('jos', 1)?.id).toBe('torah-neviim');
    expect(seamAt('mal', 4)?.id).toBe('neviim-ketuvim');
    expect(seamAt('psa', 1)?.id).toBe('neviim-ketuvim');
    expect(seamAt('psa', 2)?.id).toBe('neviim-ketuvim');
    expect(seamAt('2ch', 35)?.id).toBe('ketuvim-new-testament');
    expect(seamAt('2ch', 36)?.id).toBe('ketuvim-new-testament');
    expect(seamAt('mat', 1)?.id).toBe('ketuvim-new-testament');
    for (const [code, n] of [['deu', 33], ['jos', 2], ['mal', 3], ['psa', 3], ['2ch', 34], ['mat', 2], ['gen', 1], ['rom', 8]] as const) expect(seamAt(code, n)).toBeUndefined();
  });

  it('seamsOfBook finds the seam a book is in', () => {
    expect(seamsOfBook('jos').map((s) => s.id)).toEqual(['torah-neviim']);
    expect(seamsOfBook('mat').map((s) => s.id)).toEqual(['ketuvim-new-testament']);
    expect(seamsOfBook('gen')).toEqual([]);
  });

  it('each carries a one-line note naming the words that stitch it, with their references', () => {
    const note = (id: string) => SEAMS.find((s) => s.id === id)!.note;
    expect(note('torah-neviim')).toContain('Deuteronomy 34:10');
    expect(note('torah-neviim')).toContain('Joshua 1:8');
    expect(note('torah-neviim')).toContain('day and night');
    expect(note('neviim-ketuvim')).toContain('Malachi 4:4');
    expect(note('neviim-ketuvim')).toContain('Psalm 1:2');
    expect(note('neviim-ketuvim')).toContain('day and night');
    expect(note('ketuvim-new-testament')).toContain('2 Chronicles 36:23');
    expect(note('ketuvim-new-testament')).toContain('Matthew 1');
    for (const s of SEAMS) expect(s.note).not.toContain('\n');
  });
});
