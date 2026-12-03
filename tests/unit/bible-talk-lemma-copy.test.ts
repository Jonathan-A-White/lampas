// mw-qtu3zvz.292: the 2026-12-03 smoke sent profile-quick-reader and the model put ἀγάπαω (accent on the wrong syllable) in
// words.0.lemma where ἀγαπάω was wanted: it retyped the lemma instead of copying it. The instructions say where `words` come
// from but not that a lemma is COPIED. The rule is said once, in the contract, for both `words[].lemma` and `greek_offer.lemma`.
import { describe, expect, it } from 'vitest';
import { instructionsOf } from '../../scripts/grind-parts';
import '../support/grinds-in-graph';

describe('a lemma is copied, never retyped (mw-qtu3zvz.292)', () => {
  const contract = instructionsOf('bible-talk');
  const rule = (): string => {
    const at = contract.indexOf('COPY');
    return at < 0 ? '' : contract.slice(at, contract.indexOf('\n', at));
  };

  it('the contract says a `words` lemma and a `greek_offer` lemma are copied character for character from `greek_words`', () => {
    const line = rule();
    expect(line, 'no line of the bible-talk instructions says COPY').not.toBe('');
    expect(line).toContain('greek_words');
    expect(line).toContain('`words`');
    expect(line).toContain('`greek_offer`');
    expect(line).toMatch(/character for character/);
    expect(line).toMatch(/accents/);
    expect(line).toMatch(/never retyped/);
  });

  it('says it once in the instructions', () => {
    expect(instructionsOf('bible-talk').match(/character for character/g)?.length).toBe(1);
  });
});
