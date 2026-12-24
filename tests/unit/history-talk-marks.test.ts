// tests/unit/history-talk-marks.test.ts — which talk a row of History's thread carries (mw-fi2wq9i.9, src/history/talkMarks.ts): one on a chapter it visited, asked during that visit.
import { describe, expect, it } from 'vitest';
import { ANSWER_MS, talkMarks } from '../../src/history/talkMarks';

const at = Date.UTC(2026, 11, 21, 7, 10);
const MIN = 60_000;
const visit = (book: string, chapter: number, start: number, length: number) => ({ chapter: { book, chapter }, start, length, listened: false });
const talkOf = (...turns: [string, number][]) => talkMarks(turns);

describe('the talk of a row of the thread', () => {
  const john = [visit('jhn', 1, at, 5 * MIN)];

  it('is one asked about a chapter it visited while he was on it, of the chapter, a verse, a passage or its quiz', () => {
    for (const ref of ['jhn.1', 'jhn.1.14', 'jhn.1.1-18', 'jhn.1:quiz', 'jhn.1.14:quiz']) expect(talkOf([ref, at + MIN])(john)).toBe(ref);
  });

  it('is none for another chapter or book, a talk of a screen or of its own', () => {
    for (const ref of ['jhn.2', 'rom.1', 'screen.goal', `talk.${at}`, 'xyz.1']) expect(talkOf([ref, at + MIN])(john)).toBeUndefined();
  });

  it('is none for one asked before he came, or long after he left; the answer may land just after', () => {
    expect(talkOf(['jhn.1', at - 1])(john)).toBeUndefined();
    expect(talkOf(['jhn.1', at + 5 * MIN + ANSWER_MS])(john)).toBe('jhn.1');
    expect(talkOf(['jhn.1', at + 5 * MIN + ANSWER_MS + 1])(john)).toBeUndefined();
  });

  it('is the one asked last when there are several', () => {
    expect(talkOf(['jhn.1.3', at + 2 * MIN], ['jhn.1.14', at + 4 * MIN], ['jhn.1.1', at + MIN])(john)).toBe('jhn.1.14');
  });

  it('is found on any chapter of the pages he turned, and on each chapter a passage runs into', () => {
    const turned = [visit('jhn', 1, at, MIN), visit('jhn', 2, at + MIN, MIN)];
    expect(talkOf(['jhn.2.4', at + MIN + 1])(turned)).toBe('jhn.2.4');
    // asked on chapter 1's visit, about a chapter he was not on then
    expect(talkOf(['jhn.2.4', at + 1])([turned[0]])).toBeUndefined();
    expect(talkOf(['isa.3.16-4:1', at + 1])([visit('isa', 4, at, MIN)])).toBe('isa.3.16-4:1');
  });
});
