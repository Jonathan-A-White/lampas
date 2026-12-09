// mw-bwvd21a: a go the app cannot open says why, in his words, not a bare 'Could not open X' (src/talk/go.ts refusedGoLine).
import { describe, expect, it } from 'vitest';
import { refusedGoLine } from '../../src/talk/go';
import { bibleTalkRegistry } from '../../src/tutor/registry';
import '../support/grinds-in-graph';

const line = (go: unknown) => refusedGoLine(go, bibleTalkRegistry());

describe('refusedGoLine', () => {
  it('says how many chapters a book has when the chapter is past its end', () => {
    expect(line({ book: 'Colossians', chapter: 9 })).toBe('Could not open Colossians 9: Colossians has 4 chapters');
    expect(line({ book: 'Psalms', chapter: 151 })).toBe('Could not open Psalms 151: Psalms has 150 chapters');
    expect(line({ name: 'chapter', args: { book: 'jhn', chapter: 99 } })).toBe('Could not open jhn 99: John has 21 chapters');
    expect(line({ book: 'Jude', chapter: 2 })).toBe('Could not open Jude 2: Jude has 1 chapter');
    expect(line({ book: 'Colossians', chapter: 0 })).toBe('Could not open Colossians 0: Colossians has 4 chapters');
  });

  it('says the app has no such book', () => {
    expect(line({ book: 'Enoch', chapter: 23 })).toBe('Could not open Enoch 23: the app has no book called Enoch');
    expect(line({ name: 'chapter', args: { book: 'Enoch', chapter: 1 } })).toBe('Could not open Enoch 1: the app has no book called Enoch');
  });

  it('says the tutor did not name a book and a chapter when the go is in no shape the app reads', () => {
    expect(line('Colossians 1')).toBe('Could not open Colossians 1: the tutor did not give it as a book and a chapter');
    expect(line(null)).toBe('Could not open that chapter: the tutor did not give it as a book and a chapter');
    expect(line({ book: 'Colossians', chapter: 'one' })).toBe('Could not open Colossians one: the tutor did not give it as a book and a chapter');
  });

  it('says the app has no such place, or cannot open it the way the tutor asked', () => {
    expect(line({ name: 'the-moon' })).toBe('Could not open the-moon: the app has no place by that name');
    expect(line({ name: 'words', args: { page: 2 } })).toBe('Could not open Words: the tutor asked for it in a way the app cannot open');
  });
});
