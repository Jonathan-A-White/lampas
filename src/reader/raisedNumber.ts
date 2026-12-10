// src/reader/raisedNumber.ts — how a verse number is set in a paragraph, the Reader's (ParagraphView) and the split dock's (TextDock) alike.
import type { Verse } from '../data/chapter';
import { septuagintNumber } from './septuagint';

/** Whether a verse's label in a paragraph is wider than the 44 px box the -mx-3 pull-in is made for (a bare number leaves slack on each side): a label with the Greek number beside it ('1 (22:1)') or a range ('15-16', a row englishRows folded: mw-u2w5klk.329); pulled in, the verse's words would start under it (mw-u2w5klk.279). */
export const wideNumber = (verse: Verse, septuagint: number | undefined): boolean => septuagint !== undefined && (septuagintNumber(verse, septuagint).greek !== undefined || verse.through !== undefined);

/** The classes of a verse number's button in a paragraph, the Reader's and the split dock's alike: the small raised number (a `sup` inside it) in a button that is still 44 px square. */
export const raisedNumberClass = (wide: boolean, range: boolean): string =>
  `${wide ? `${range ? 'me-2 px-2' : 'me-1 px-1'} whitespace-nowrap` : '-mx-3'} inline-block min-h-(--lp-tap) min-w-(--lp-tap) text-center align-baseline font-sans leading-(--lp-tap)`;
