// src/data/paradigms/layout.ts — how many columns of a paradigm table fit a width, and which columns go together (mw-svw421.40, which folds
// mw-svw421.15, .26 and .27). The arithmetic is learn-kit/table's (mw-g2cslw4.2): the table's own forms and headings in rem, so it follows the Text size (rem is the root
// font size, which --lp-scale sets): a table that does not fit in one block is drawn as several, each holding the columns that fit, one under
// the other, with the row labels repeated. Nothing is made smaller and nothing scrolls sideways. What stays here is how wide a Greek or Hebrew form is drawn (the kit's Sizing)
// and which way a table runs. ParadigmsScreen measures the box and draws.
import { blocksOf, columnNeedRem as kitColumnNeedRem, columnsThatFit as kitColumnsThatFit, formSizeOf, type Cell, type Sizing } from 'learn-kit/table';
import { kitTable } from './kit';
import type { Paradigm, ParadigmCell } from './types';

export { blocksOf };

/** The row-label column: 5.5rem (w-[5.5rem], not tailwind w-22: spacing stays in pixels as the Text size grows, rem does not). */
export const LABEL_REM = 5.5;

/** The Greek forms' width, as a share of their size per letter. A serif Greek (Gentium Plus, Noto Serif) averages about 0.55; this leaves room. */
const GREEK_EM_PER_LETTER = 0.62;

/** The size of a Hebrew form in rem (text-2xl): the pointed Hebrew is read at the Greek's larger size. */
export const HEBREW_REM = 1.5;
/** A Hebrew letter's width as a share of its size; the points under and over it add none. */
const HEBREW_EM_PER_LETTER = 0.62;
const HEBREW_MARKS = /[֑-ׇ]/g;

/** Which way a table is drawn: a Hebrew table right to left, its person (row label) column at the right and its first column next to it (mw-gdcyf98.13); every other table left to right. */
export const tableDirection = (table: Paradigm): 'rtl' | 'ltr' => (table.rows[0]?.cells.some((cell) => cell.lang === 'he') ? 'rtl' : 'ltr');

/** The size of a table's Greek in rem: the larger one where there are one or two columns to share the width, as before. */
export const greekRemOf = (table: Paradigm): number => formSizeOf(kitTable(table));

/** How wide a cell's form is, in rem: Greek by its letters, Hebrew by its consonants (a point is no letter), none for English. */
const SIZING: Sizing = {
  labelRem: LABEL_REM,
  formRem: (cell, table) => {
    const { lang, form } = cell as Cell & Partial<Pick<ParadigmCell, 'lang'>>;
    if (lang === 'el') return form.length * GREEK_EM_PER_LETTER * formSizeOf(table);
    if (lang === 'he') return form.replace(HEBREW_MARKS, '').length * HEBREW_EM_PER_LETTER * HEBREW_REM;
    return 0;
  },
};

/** The width of column `c` in rem: its widest Greek form, or its heading if that is wider. */
export const columnNeedRem = (table: Paradigm, c: number, span = 1): number => kitColumnNeedRem(kitTable(table), c, span, SIZING);

/** How many columns fit a box `widthRem` wide (at least one, at most all). */
export const columnsThatFit = (table: Paradigm, widthRem: number): number => kitColumnsThatFit(kitTable(table), widthRem, SIZING);
