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

// A sweep of data/lxx/morpheus/m12 against TBESG's G:A-only headings (story mw-u2w5klk.936) found more adjectives the cache reads as nouns: νῆστις (Dan. "ηὐλίσθη νῆστις", fasting), τετράπους,
// ὕπαιθρος (Prov. "γωνίας ὑπαίθρου", a corner in the open: feminine, where the cache's N-GSN is plainly wrong) and the number τέσσαρες. Nouns the sweep also met stay nouns (δεκάτη, θράσος, ὀπισθότονος "tetanus").
describe('more adjectives Morpheus reads as nouns (mw-u2w5klk.936)', () => {
  const lexicon = readTbesg(
    [
      'G3523\tG3523 =\tG3523\tνῆστις\tnēstis\tG:A\tfasting\t<b>νῆστις</b>, -ιδος',
      'G5074\tG5074 =\tG5074\tτετράπους\ttetrapous\tG:A\tfour-footed\t<b>τετράπους</b>, -ουν',
      'G5231\tG5231 =\tG5231\tὕπαιθρος\thypaithros\tG:A\tin the open air\t<b>ὕπαιθρος</b>, -ον',
      'G5064\tG5064 =\tG5064\tτέσσαρες\ttessares\tG:A\tfour\t<b>τέσσαρες</b>, -α',
      'G1181\tG1181 =\tG1181\tδεκάτη\tdekatē\tG:A\ta tenth\t<b>δεκάτη</b>',
      'G2294\tG2294 =\tG2294\tθράσος\tthrasos\tG:A\tboldness\t<b>θράσος</b>, τό',
      'G3924\tG3924 =\tG3924\tὀπισθότονος\topisthotonos\tG:A\ttetanus\t<b>ὀπισθότονος</b>',
    ].join('\n'),
  );
  const parser = { lexicon, ntPos: new Map<string, Set<string>>() };
  const morpheus = (lemma: string, morph: string): WordCandidate => ({ lemma: nfc(lemma), morph, support: 0, share: 0, via: ['Morpheus: the second method, a build tool'], source: 'morpheus' });
  const listing = (form: string, lemma: string, morphs: string[]): PendingWord['candidates'] => {
    const word: PendingWord = { ref: 'Dan.6:18#9', candidates: morphs.map((m) => morpheus(lemma, m)), notes: [] };
    return completeReadings([word], () => nfc(form), undefined, parser)[0].candidates;
  };
  const live = (got: PendingWord['candidates']): string[] => got.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);

  it.each([
    ['νῆστις', 'νῆστις', ['N-NSF', 'N-NSM'], ['A-NSF', 'A-NSM']],
    ['τετράποσιν', 'τετράπους', ['N-DPF', 'N-DPM', 'N-DPN'], ['A-DPF', 'A-DPM', 'A-DPN']],
    ['τετράποδι', 'τετράπους', ['N-DSF', 'N-DSM', 'N-DSN'], ['A-DSF', 'A-DSM', 'A-DSN']],
    ['ὑπαίθρου', 'ὕπαιθρος', ['N-GSN'], ['A-GSN']],
    ['τέσσαρες', 'τέσσαρες', ['N-NPF', 'N-NPM', 'N-VPF', 'N-VPM'], ['A-NPF', 'A-NPM', 'A-VPF', 'A-VPM']],
  ])('lists %s (%s) as the adjective, with the noun reading hidden', (form, lemma, nouns, adjectives) => {
    const got = listing(form, lemma, nouns);
    expect(live(got)).toEqual(expect.arrayContaining(adjectives.map((m) => nfc(`${lemma} ${m}`))));
    for (const m of nouns) {
      expect(live(got)).not.toContain(nfc(`${lemma} ${m}`));
      // still a candidate for a choice that names it
      expect(got.some((c) => c.lemma === nfc(lemma) && c.morph === m && c.hidden)).toBe(true);
    }
  });

  it.each([
    ['δεκάτης', 'δεκάτη', 'N-GSF'],
    ['θράσει', 'θράσος', 'N-DSN'],
    ['ὀπισθότονος', 'ὀπισθότονος', 'N-NSM'],
  ])('leaves the noun %s (%s) %s alone', (form, lemma, morph) => {
    const got = listing(form, lemma, [morph]);
    expect(live(got)).toContain(nfc(`${lemma} ${morph}`));
    expect(live(got).filter((l) => l.startsWith(nfc(`${lemma} A-`)))).toEqual([]);
  });
});
