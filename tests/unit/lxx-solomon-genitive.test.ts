// Σαλωμῶντος (Pro.1:1#2, story mw-u2w5klk.562): the genitive of a name in -ών is read by the form's own rule, under the lexicon's lemma 'Σολομών, Σαλωμών'.
import { describe, expect, it } from 'vitest';
import { completeReadings, type CompleteContext } from '../../scripts/lxx/complete';
import { type PendingWord } from '../../scripts/lxx/derive';
import { declinedNameReadings } from '../../scripts/lxx/parser';
import { readTbesg } from '../../scripts/lxx/tbesg';

const nfc = (s: string): string => s.normalize('NFC');
const SOLOMON = nfc('Σολομών, Σαλωμών');

describe('the genitive of a name in -ών (mw-u2w5klk.562)', () => {
  it('reads Σαλωμῶντος as the genitive of Σαλωμών', () => {
    const got = declinedNameReadings('Σαλωμῶντος').map((c) => `${c.lemma} ${c.morph}`);
    expect(got).toContain(nfc('Σαλωμών N-GSM'));
  });

  it('lists Σαλωμῶντος (Pro.1:1#2) under the lexicon\'s lemma', () => {
    const parser = { lexicon: readTbesg(''), ntPos: new Map<string, Set<string>>([[SOLOMON, new Set(['N:M'])]]) };
    const word: PendingWord = { ref: 'Pro.1:1#2', candidates: [], notes: [] };
    const context: CompleteContext = { capital: () => true };
    const got = completeReadings([word], () => nfc('Σαλωμῶντος'), undefined, parser, context)[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
    expect(got).toContain(`${SOLOMON} N-GSM`);
  });

  it('does not read a form in -ῶντος that is not a name\'s as one', () => {
    expect(declinedNameReadings('Λέγων').map((c) => c.morph)).not.toContain('N-GSM');
  });
});
