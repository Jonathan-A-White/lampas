// What a copy says ("Copied ..." on a status, a chip or a toast) goes by itself on a real timer (src/copy/useCopyHold.ts ROW_MS, COPIED_MS; the other COPIED_MS and
// TOAST_MS of src are the same 2.5 s). A loaded host takes longer than that between the step that taps and the step that reads, so copy-hold.steps.tsx starts its test
// clock in open(), before the app is drawn, and holds both timers on it (mw-06ggew.55: 'the row says "Copied Romans 8:13-17"' read an empty row in a gate), and every
// other step file whose feature reads "Copied" holds them with tests/support/hold-timers.ts holdCopiedTimers, or holds its own clock (mw-06ggew.70, mw-06ggew.84).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '../..');
const read = (path: string): string => readFileSync(join(root, path), 'utf8');
const source = read('features/steps/copy-hold.steps.tsx');

/** A feature's step that reads "Copied ...", and a step file's own string or pattern that does (not one in a comment line). */
const SAYS_COPIED = /^\s*(?:Given|When|Then|And|But)\b.*"Copied\b/m;
const CODE_SAYS_COPIED = /^(?!\s*\/\/).*['"`/]\^?Copied\b/m;
/** A step file that holds the row and the toast on a clock of its own, by either delay (a comment or an import alone does not). */
const OWN_CLOCK = /\bms\s*(?:===|!==)\s*(?:COPIED_MS|ROW_MS)\b/;
const HELPER = /\bholdCopiedTimers\(\)/;

/** Every step file under features/steps. */
const stepFiles = readdirSync(join(root, 'features/steps'), { recursive: true, encoding: 'utf8' })
  .filter((name) => /\.steps\.tsx?$/.test(name))
  .map((name) => `features/steps/${name}`)
  .sort();

const saysCopied = (path: string): boolean => {
  const code = read(path);
  const features = [...code.matchAll(/loadFeature\('(features\/[^']+\.feature)'\)/g)].map((match) => match[1]);
  // a feature shared by several step files is split by tag (includeTags): only the tagged scenarios are this file's
  const tag = /includeTags:\s*\['([^']+)'\]/.exec(code)?.[1];
  return CODE_SAYS_COPIED.test(code) || features.some((feature) => SAYS_COPIED.test(scenariosOf(read(feature), tag)));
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

describe('every step file that reads "Copied"', () => {
  const reading = stepFiles.filter(saysCopied);

  it('is found by the features it loads, a tagged part of one too', () => {
    expect(reading).toContain('features/steps/copy-format.steps.tsx');
    expect(reading).toContain('features/steps/bible-talk/answer.steps.tsx');
    expect(reading).not.toContain('features/steps/bible-talk/grist.steps.tsx');
  });

  it('holds the copy timers: tests/support/hold-timers.ts holdCopiedTimers, or a clock of its own', () => {
    const onTheHost = reading.filter((path) => {
      const code = read(path);
      return !HELPER.test(code) && !OWN_CLOCK.test(code);
    });
    expect(onTheHost, '"Copied" goes by itself after 2.5 s: call holdCopiedTimers() before the tap').toEqual([]);
  });
});
