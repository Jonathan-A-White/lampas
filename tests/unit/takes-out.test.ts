// takesOut (mw-fi2wq9i.65): whether an edit took words of his away.
import { describe, expect, it } from 'vitest';
import { takesOut } from '../../src/data/takesOut';

describe('takesOut', () => {
  it('a word gone is true', () => {
    expect(takesOut('My brother is ill.', 'My brother is.')).toBe(true);
    expect(takesOut('slow', '')).toBe(true);
    expect(takesOut('I am a teacher', 'I am a nurse')).toBe(true);
    expect(takesOut('λόγος is a word', 'is a word')).toBe(true);
  });

  it.each([
    ['a word added', 'My brother is ill.', 'My brother is very ill.'],
    ['the same words in another order', 'slow and steady', 'steady and slow'],
    ['other spacing', 'a b', '  a \n\n b '],
    ['other case', 'My Brother', 'my brother'],
    ['other punctuation', 'ill, today.', 'ill today!'],
    ['the same letters composed another way', 'café', 'café'],
    ['an empty before', '', 'anything'],
    ['an empty before and after', '', ''],
  ])('%s is false', (_what, before, after) => {
    expect(takesOut(before, after)).toBe(false);
  });
});
