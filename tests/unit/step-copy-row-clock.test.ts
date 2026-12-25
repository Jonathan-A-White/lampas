// What a copy says ("Copied ..." on a status, a chip or a toast) goes by itself on a real timer (src/copy/useCopyHold.ts ROW_MS, COPIED_MS; the other COPIED_MS and
// TOAST_MS of src are the same 2.5 s). A loaded host takes longer than that between the step that taps and the step that reads, so copy-hold.steps.tsx starts its test
// clock in open(), before the app is drawn, and holds both timers on it (mw-06ggew.55: 'the row says "Copied Romans 8:13-17"' read an empty row in a gate), and every
// other step file whose feature reads "Copied" holds them with tests/support/hold-timers.ts holdCopiedTimers, or holds its own clock (mw-06ggew.70, mw-06ggew.84).
// The app's other short messages go by the same delay, so a step `a toast says "..."` (TOAST_MS), one that reads "Link copied" (src/PageActions.tsx) or one `the chip says
// "..."` asks for the same (mw-06ggew.95). The tutor's chip (src/TutorLinks.tsx) says "Could not read ..." and "This phone cannot share" for COPIED_MS too, words that the
// "Copied" search does not see (mw-06ggew.107); `the chip says just Today` is another chip, which stays, so the quote after `says` is asked for.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '../..');
const read = (path: string): string => readFileSync(join(root, path), 'utf8');
const source = read('features/steps/copy-hold.steps.tsx');

/** A feature's step that reads "Copied ...", and a step file's own string or pattern that does (not one in a comment line). */
const SAYS_COPIED = /^\s*(?:Given|When|Then|And|But)\b.*"Copied\b/m;
const CODE_SAYS_COPIED = /^(?!\s*\/\/).*['"`/]\^?Copied\b/m;
/** A feature's step that reads a toast, the tutor's chip or "Link copied", and a step file's own string or pattern that reads "Link copied". */
const SAYS_SHORT = /^\s*(?:Given|When|Then|And|But)\b.*(?:\ba toast says "|\bthe chip says "|"Link copied")/m;
const CODE_SAYS_LINK_COPIED = /^(?!\s*\/\/).*['"`/]\^?Link copied\b/m;
/** A step file that holds the row and the toast on a clock of its own, by either delay (a comment or an import alone does not). */
const OWN_CLOCK = /\bms\s*(?:===|!==)\s*(?:COPIED_MS|ROW_MS)\b/;
const HELPER = /\bholdCopiedTimers\(\)/;

/** Every step file under features/steps. */
const stepFiles = readdirSync(join(root, 'features/steps'), { recursive: true, encoding: 'utf8' })
  .filter((name) => /\.steps\.tsx?$/.test(name))
  .map((name) => `features/steps/${name}`)
  .sort();

/** Whether a feature's steps (or one file's tagged part of them) read a message that goes by itself. */
const readInSteps = (scenarios: string): boolean => SAYS_COPIED.test(scenarios) || SAYS_SHORT.test(scenarios);

const saysShortMessage = (path: string): boolean => {
  const code = read(path);
  const features = [...code.matchAll(/loadFeature\('(features\/[^']+\.feature)'\)/g)].map((match) => match[1]);
  // a feature shared by several step files is split by tag (includeTags): only the tagged scenarios are this file's
  const tag = /includeTags:\s*\['([^']+)'\]/.exec(code)?.[1];
  if (CODE_SAYS_COPIED.test(code) || CODE_SAYS_LINK_COPIED.test(code)) return true;
  return features.some((feature) => readInSteps(scenariosOf(read(feature), tag)));
};

const scenariosOf = (feature: string, tag: string | undefined): string => {
  if (!tag) return feature;
  return feature
    .split(/^(?=\s*@)/m)
    .filter((block) => new RegExp(`^\\s*(?:@\\S+\\s+)*@${tag}\\b`).test(block))
    .join('\n');
};

describe('the copy-hold steps', () => {
  it('start the clock of the row and the toast before every scenario draws the app', () => {
    const open = /async function open\([\s\S]*?\n}\n/.exec(source)?.[0] ?? '';
    expect(open).toContain('render(<App />)');
    expect(open.slice(0, open.indexOf('render(<App />)')), 'open() draws the app with what was copied still timed by the host').toContain('startRowClock();');
    expect(source, 'the clock holds the toast of a heading as it holds the row').toContain('ms !== ROW_MS && ms !== COPIED_MS');
  });
});

describe('every step file that reads "Copied", a toast, the tutor\'s chip or "Link copied"', () => {
  const reading = stepFiles.filter(saysShortMessage);

  it('is found by the features it loads, a tagged part of one too', () => {
    expect(reading).toContain('features/steps/copy-format.steps.tsx');
    expect(reading).toContain('features/steps/bible-talk/answer.steps.tsx');
    expect(reading).not.toContain('features/steps/bible-talk/grist.steps.tsx');
    expect(reading).toContain('features/steps/variants-reader.steps.tsx'); // a toast
    expect(reading).toContain('features/steps/page-aloud.steps.tsx'); // "Link copied"
    expect(reading).toContain('features/steps/tutor-copy.steps.tsx'); // the tutor's chip
  });

  it("is found by a step that reads the tutor's chip, whatever the chip says, and not by another chip", () => {
    expect(readInSteps('    Then the chip says "Could not read Hebrews 10"\n')).toBe(true);
    expect(readInSteps('    And the chip says "This phone cannot share"\n')).toBe(true);
    expect(readInSteps('    Then With Tick boxes off the chip says just Today\n')).toBe(false);
    expect(readInSteps('  Scenario: With Tick boxes off the chip says just Today\n')).toBe(false);
  });

  it('holds the copy timers: tests/support/hold-timers.ts holdCopiedTimers, or a clock of its own', () => {
    const onTheHost = reading.filter((path) => {
      const code = read(path);
      return !HELPER.test(code) && !OWN_CLOCK.test(code);
    });
    expect(onTheHost, 'a copy, toast, "the chip says" or "Link copied" message goes by itself after 2.5 s: call holdCopiedTimers() before the tap').toEqual([]);
  });
});
