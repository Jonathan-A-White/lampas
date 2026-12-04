// The Sermons sheet reads the service's references with the bundled index's verse COUNTS (src/sermons/merge.ts canonVerses); a count is not always the chapter's last verse NUMBER
// (Neh 7 counts 72 and ends at 73, because the text omits a verse), so osis's chapter range must still end at the number (mw-u2w5klk.568).
import { describe, expect, it } from 'vitest';
import { canonVerses, rowOfService } from '../../src/sermons/merge';
import { parseOsisRef } from '../../src/sermons/osis';
import type { ServiceSermon } from '../../src/services/sermons';

const sermon = (ref: string): ServiceSermon => ({
  source: 'test',
  id: 'a',
  title: 'A sermon',
  preacher: null,
  date: null,
  url: 'https://sermons.test/a',
  alt_url: null,
  kind: 'link',
  ref,
  role: 'text',
  width: 1,
});

describe('canonVerses and the last verse number', () => {
  it('hands osis a count of 72 for Nehemiah 7 and still reads the chapter as ending at verse 73', () => {
    expect(canonVerses('neh')?.[6]).toBe(72);
    expect(parseOsisRef('Neh.7', canonVerses)).toEqual({ ok: true, parts: [{ book: 'neh', chapter: 7, from: 1, to: 73 }] });
    expect(parseOsisRef('Neh.7.73', canonVerses)).toMatchObject({ ok: true, parts: [{ book: 'neh', chapter: 7, from: 73, to: 73 }] });
    expect(parseOsisRef('Neh.7.1-Neh.8.1', canonVerses)).toMatchObject({ ok: true, parts: [{ chapter: 7, from: 1, to: 1, toChapter: 8 }] });
  });

  it('keeps a Nehemiah 7:73 sermon of the service in its row, at 73, not cut at 72', () => {
    expect(rowOfService(sermon('Neh.7.70-Neh.7.73'), 'neh')?.ref).toEqual({ book: 'neh', chapter: 7, from: 70, to: 73 });
    expect(rowOfService(sermon('Neh.7'), 'neh')?.ref).toEqual({ book: 'neh', chapter: 7, from: 1, to: 73 });
  });

  it('still refuses a verse past the last number', () => {
    expect(parseOsisRef('Neh.7.74', canonVerses)).toMatchObject({ ok: false });
  });
});
