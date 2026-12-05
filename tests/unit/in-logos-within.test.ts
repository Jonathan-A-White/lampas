// A book that holds only part of a Bible book is offered only where it has the verse (mw-qtu3zvz.238): Wiersbe's Be Skillful is on Proverbs 1:8 to 9:18 (its ReferenceSupersets, `bible.20.1.8-20.9.18`),
// so at Proverbs 19:3 Logos opened its contents and then 'Navigation failed' at Prov 7:10. The catalogue holds that span as `within`, and every row of the chooser is checked against it.
import { describe, expect, it } from 'vitest';
import { hasDgcb, inLogosRows, spanHolds, withEnduringWord } from '../../src/library/inLogos';
import { spansOfSupersets } from '../../src/library/parseExport';
import { CATALOGUE, entriesOf } from '../../src/resources/catalogue';
import { ENDURING_WORD_ENTRY } from '../../src/resources/enduringWord';
import { bibleRef } from '../../src/resources/logosBible';
import { EVERY_BOOK } from '../support/logos-import';

const SKILLFUL = 'LLS:29.25.1';
const states = new Map(CATALOGUE.map((e) => [e.resource, 'on' as const]));
const rowsAt = (book: string, chapter: number, verse?: number) => inLogosRows(CATALOGUE, states, { book, chapter, verse }, EVERY_BOOK);

describe('the span of a book a ReferenceSupersets cell holds', () => {
  it('is read for a book the cell does not hold whole', () => {
    expect(spansOfSupersets('bible.20.1.8-20.9.18')).toEqual({ pro: '1.8-9.18' });
    expect(spansOfSupersets('bible.66.2.1-67.3.5')).toEqual({ rom: '2.1-', '1co': '-3.5' });
    expect(spansOfSupersets('bible.20.4-20.9')).toEqual({ pro: '4-9' });
  });

  it('is nothing for a book held whole, by one token or by several', () => {
    expect(spansOfSupersets('bible.20.1.1-20.31.31')).toEqual({});
    expect(spansOfSupersets('bible.1.1.1-39.4.6\tbible.61.1.1-87.22.21')).toEqual({});
    expect(spansOfSupersets('bible+esv.61-87')).toEqual({});
    expect(spansOfSupersets('bible.20.1.1-20.5.5\tbible.20.6.1-20.31.31')).toEqual({});
    expect(spansOfSupersets('dayofyear.1.1-12.31')).toEqual({});
    expect(spansOfSupersets('')).toEqual({});
  });

  it('holds a place by its chapter and verse', () => {
    expect(spanHolds('1.8-9.18', 1, 7)).toBe(false);
    expect(spanHolds('1.8-9.18', 1, 8)).toBe(true);
    expect(spanHolds('1.8-9.18', 1)).toBe(true);
    expect(spanHolds('1.8-9.18', 9, 18)).toBe(true);
    expect(spanHolds('1.8-9.18', 9, 19)).toBe(false);
    expect(spanHolds('1.8-9.18', 19, 3)).toBe(false);
    expect(spanHolds('4-9', 9, 40)).toBe(true);
    expect(spanHolds('2.1-', 30, 2)).toBe(true);
    expect(spanHolds('-3.5', 1, 1)).toBe(true);
  });
});

describe('Be Skillful in the chooser', () => {
  it('is catalogued with the span its export names', () => {
    expect(entriesOf('commentary').find((e) => e.resource === SKILLFUL)?.within).toEqual({ pro: '1.8-9.18' });
  });

  it('is offered inside Proverbs 1:8 to 9:18, with a reference Logos can resolve in it, and not at Proverbs 19:3', () => {
    const at = rowsAt('pro', 7, 10).find((r) => r.entry.resource === SKILLFUL);
    expect(at?.link.url).toBe(`logosres:${SKILLFUL};ref=Bible.Pr7.10`);
    expect(rowsAt('pro', 19, 3).map((r) => r.entry.resource)).not.toContain(SKILLFUL);
    expect(rowsAt('pro', 1, 7).map((r) => r.entry.resource)).not.toContain(SKILLFUL);
    expect(rowsAt('pro', 9, 18).map((r) => r.entry.resource)).toContain(SKILLFUL);
    expect(rowsAt('pro', 19, 3).map((r) => r.entry.resource)).toEqual(expect.arrayContaining(['LLS:29.1.8', 'LLS:BST20PR']));
  });
});

describe('every row of the chooser, Old and New Testament', () => {
  const BOOKS = [...new Set(CATALOGUE.flatMap((e) => e.covers ?? []))];

  it('opens at a Bible reference its own book holds: Bible.<book><chapter>.<verse>, inside the span the catalogue names', () => {
    for (const book of BOOKS) {
      for (const [chapter, verse] of [[1, 1], [3, 5], [9, 18], [19, 3], [40, 2]] as const) {
        for (const row of rowsAt(book, chapter, verse)) {
          const ref = bibleRef(book, chapter, verse);
          if (row.entry.kind !== 'bible') expect(row.link.url, `${row.entry.resource} at ${book} ${chapter}:${verse}`).toBe(`logosres:${row.entry.resource};ref=${ref}`);
          const span = row.entry.within?.[book];
          if (span) expect(spanHolds(span, chapter, verse), `${row.entry.resource} at ${book} ${chapter}:${verse} is offered outside ${span}`).toBe(true);
        }
      }
    }
  });

  it('names a missing chapter only for a book it covers, inside the span it holds', () => {
    for (const e of CATALOGUE) {
      for (const [book, chapters] of Object.entries(e.missing ?? {})) {
        expect(e.covers, `${e.resource} ${book}`).toContain(book);
        for (const chapter of chapters) expect(spanHolds(e.within?.[book] ?? '-', chapter), `${e.resource} ${book} ${chapter} is missing from outside its span`).toBe(true);
      }
    }
  });

  it('names a span only for a book it covers', () => {
    for (const e of CATALOGUE) for (const book of Object.keys(e.within ?? {})) expect(e.covers, `${e.resource} ${book}`).toContain(book);
  });
});

// His report of 2026-12-04 (mw-qtu3zvz.293): at Psalms 77:18 the chooser offered DGCB Ps, whose contents, in his Logos, are a selection of psalms (Psalm 67, 73, 86, 119 and the Psalms of Ascent among them;
// the contents are on his screenshots, not in the export, whose ReferenceSupersets say `bible.19.1-19.119.176`), and Logos opened it at Ps 1:1 with 'Navigation failed'. data/logos has no list of its psalms, so the
// catalogue names the psalm known to be missing (`missing`, from the rules' "missing" by Resource ID).
describe('DGCB Ps, a selection of psalms, at Psalms 77:18', () => {
  const DGCB_PS = 'LLS:GUZIKCOMM19PS';
  const psalm = (chapter: number, verse: number) => rowsAt('psa', chapter, verse);
  const place = (chapter: number, verse: number) => ({ book: 'psa', chapter, verse });

  it('is catalogued as lacking Psalm 77', () => {
    expect(entriesOf('commentary').find((e) => e.resource === DGCB_PS)?.missing).toEqual({ psa: [77] });
  });

  it('is not offered at Psalm 77, and Enduring Word\'s Psalm 77 page stands in its place', () => {
    const rows = psalm(77, 18);
    expect(rows.map((r) => r.entry.resource)).not.toContain(DGCB_PS);
    expect(hasDgcb(rows)).toBe(false);
    const withWeb = withEnduringWord(rows, CATALOGUE, place(77, 18));
    const web = withWeb.find((r) => r.entry.resource === ENDURING_WORD_ENTRY.resource);
    expect(web?.link.url).toContain('psalm-77');
  });

  it('still offers the books that hold Psalm 77, by the export of his library (Henry, Poole, BST, the Panorama; Be Worshipful runs to Psalm 89)', () => {
    expect(psalm(77, 18).map((r) => r.entry.resource)).toEqual(expect.arrayContaining(['LLS:29.1.8', 'LLS:BE_WRSHP', 'LLS:BST19PS', 'LLS:COMMHOLBBL', 'LLS:BBLPANORAMA']));
  });

  it('is still offered at the psalms its contents name: Psalm 67, 73, 86 and 119', () => {
    for (const chapter of [67, 73, 86, 119]) {
      const at = psalm(chapter, 1).find((r) => r.entry.resource === DGCB_PS);
      expect(at?.link.url, `Psalm ${chapter}`).toBe(`logosres:${DGCB_PS};ref=Bible.Ps${chapter}.1`);
    }
  });
});

describe('a book the export names at one place only', () => {
  it('is offered at that place and nowhere after it: The Path of Life is Psalm 119 alone, not Psalm 120 on', () => {
    expect(entriesOf('commentary').find((e) => e.resource === 'LLS:PTHLFBLSSNSLMNT')?.within).toEqual({ psa: '119-119' });
    expect(rowsAt('psa', 119, 5).map((r) => r.entry.resource)).toContain('LLS:PTHLFBLSSNSLMNT');
    expect(rowsAt('psa', 120, 1).map((r) => r.entry.resource)).not.toContain('LLS:PTHLFBLSSNSLMNT');
    expect(rowsAt('psa', 77, 18).map((r) => r.entry.resource)).not.toContain('LLS:PTHLFBLSSNSLMNT');
  });

  it('reads a token of one verse as that verse alone', () => {
    expect(spansOfSupersets('bible.35.2.4')).toEqual({ hab: '2.4-2.4' });
    expect(spansOfSupersets('bible.19.119')).toEqual({ psa: '119-119' });
  });
});
