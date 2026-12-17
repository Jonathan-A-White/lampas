// An adjective Morpheus declines in a table that holds nouns too is read by it as a noun (story mw-u2w5klk.900): μέλας ("black", TBESG G:A) is `N-NPM` for μέλανες (Zec.6:2#15 ἵπποι μέλανες) and
// `N-NSF` for μέλαινα, so the choice shipped a noun parsing. scripts/lxx/complete.ts `shapeReadings` gives the adjective's reading beside it and hides the noun's.
import { describe, expect, it } from 'vitest';
import { completeReadings } from '../../scripts/lxx/complete';
import { type PendingWord, type WordCandidate } from '../../scripts/lxx/derive';
import { readTbesg } from '../../scripts/lxx/tbesg';

const nfc = (s: string): string => s.normalize('NFC');

describe('an adjective Morpheus reads as a noun (mw-u2w5klk.900)', () => {
  const lexicon = readTbesg(
    [
      'G3189\tG3189 =\tG3189\tμέλας\tmelas\tG:A\tblack\t<b>μέλας</b>, -αινα, -αν',
      'G3188\tG3188 =\tG3188\tμέλαν\tmelan\tG:N-N\tink\t<b>μέλαν</b>, τό',
    ].join('\n'),
  );
  const parser = { lexicon, ntPos: new Map<string, Set<string>>() };
  const morpheus = (lemma: string, morph: string): WordCandidate => ({ lemma: nfc(lemma), morph, support: 0, share: 0, via: ['Morpheus: the second method, a build tool'], source: 'morpheus' });
  const listing = (form: string, candidates: WordCandidate[]): PendingWord['candidates'] => {
    const word: PendingWord = { ref: 'Zec.6:2#15', candidates, notes: [] };
    return completeReadings([word], () => nfc(form), undefined, parser)[0].candidates;
  };
  const live = (got: PendingWord['candidates']): string[] => got.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);

  it('lists Zec.6:2#15 μέλανες as the adjective A-NPM, with the noun N-NPM hidden', () => {
    const got = listing('μέλανες', [morpheus('μέλας', 'N-NPM'), morpheus('μέλας', 'N-VPM')]);
    expect(live(got)).toEqual(expect.arrayContaining([nfc('μέλας A-NPM'), nfc('μέλας A-VPM')]));
    expect(live(got)).not.toContain(nfc('μέλας N-NPM'));
    // still a candidate for a choice that names it
    expect(got.some((c) => c.lemma === nfc('μέλας') && c.morph === 'N-NPM' && c.hidden)).toBe(true);
  });

  it('lists μέλαινα as the adjective A-NSF', () => {
    const got = listing('μέλαινα', [morpheus('μέλας', 'N-NSF'), morpheus('μέλας', 'N-VSF')]);
    expect(live(got)).toEqual(expect.arrayContaining([nfc('μέλας A-NSF'), nfc('μέλας A-VSF')]));
    expect(live(got)).not.toContain(nfc('μέλας N-NSF'));
  });

  it('leaves a noun alone: μέλαν "ink" stays N-NSN', () => {
    const got = listing('μέλαν', [morpheus('μέλαν', 'N-NSN')]);
    expect(live(got)).toContain(nfc('μέλαν N-NSN'));
    expect(live(got).filter((l) => l.startsWith(nfc('μέλαν A-')))).toEqual([]);
  });
});
