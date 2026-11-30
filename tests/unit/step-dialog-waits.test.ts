// tests/unit/step-dialog-waits.test.ts — a step that opens a sheet looks for it with a wait, never with a bare getByRole('dialog') (mw-indx1x6.134, from mw-indx1x6.93).
// A sheet is drawn after the tap that opens it (a lazy chunk, a live query): on a loaded host a synchronous getByRole('dialog') straight after the click
// throws 'Unable to find an accessible element' at the helper's line, which names no step. Each of these files looks for its dialog through findByRole.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const FILES = [
  'welcome', 'reading-check', 'free-to-read', 'variants-reader', 'copy-hold', 'talk-pictures', 'sermons-settings', 'sermons', 'themes',
].map((name) => join(__dirname, '..', '..', 'features', 'steps', `${name}.steps.tsx`));

describe('the loaded-host step files (mw-indx1x6.134)', () => {
  it('hold no synchronous getByRole(\'dialog\'), only findByRole (waits) and queryByRole (asks whether it is gone)', () => {
    const found = FILES.flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .flatMap((text, i) => (/\bgetByRole\(\s*['"]dialog['"]/.test(text) ? [`${file.split('/').pop()}:${i + 1}: ${text.trim()}`] : [])),
    );
    expect(found).toEqual([]);
  });
});
