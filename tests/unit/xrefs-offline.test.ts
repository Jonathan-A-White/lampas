import { describe, expect, it } from 'vitest';
import xrefIndex from '../../public/xrefs/index.json' with { type: 'json' };
import { CANON } from '../../src/data/canon';
import { offlineUrls, type OfflineScope } from '../../src/data/offlineCopy';
import type { LxxShipped } from '../../src/data/lxxChapter';
import type { XrefIndex } from '../../src/data/xrefIndex';

// Keep on this phone takes each scope's books' cross-reference files, by the fingerprints of public/xrefs/index.json, whatever the Cross-references setting is (mw-fnvjof.17.432).

const fingerprints: Record<string, string> = xrefIndex.books;
const addresses = (lang?: 'grc' | 'hbo'): string[] => CANON.filter((b) => !lang || b.lang === lang).map((b) => `/xrefs/${b.code}.json?v=${fingerprints[b.code]}`);
const LXX: LxxShipped = { books: [] };
const xrefsOf = (scope: OfflineScope): string[] => offlineUrls(scope, undefined, undefined, LXX).filter((url) => url.startsWith('/xrefs/'));

describe('the cross-reference files in the offline copy', () => {
  it('New Testament takes the 27 New Testament books\' files', () => {
    expect(xrefsOf('nt')).toHaveLength(27);
    expect(xrefsOf('nt').sort()).toEqual(addresses('grc').sort());
  });

  it('Old Testament: Hebrew takes the 39 Old Testament books\' files', () => {
    expect(xrefsOf('hbo')).toHaveLength(39);
    expect(xrefsOf('hbo').sort()).toEqual(addresses('hbo').sort());
  });

  it('All takes the 66, each once', () => {
    expect(xrefsOf('all')).toHaveLength(66);
    expect(xrefsOf('all').sort()).toEqual(addresses().sort());
  });

  it('the Septuagint and Nothing extra take none', () => {
    expect(xrefsOf('lxx')).toEqual([]);
    expect(xrefsOf('none')).toEqual([]);
  });

  it('every address carries a fingerprint the worker keeps it under, and the index itself is not asked for', () => {
    for (const url of xrefsOf('all')) expect(url).toMatch(/^\/xrefs\/[0-9a-z]+\.json\?v=[0-9a-f]{12}$/);
  });

  it('takes the fingerprints from the index it is given, and nothing for a book the index lacks', () => {
    const given: XrefIndex = { source: '', tag: '', licence: '', books: { ezr: '0123456789ab', jud: 'ba9876543210' } };
    const of = (scope: OfflineScope) => offlineUrls(scope, { books: [] }, { sources: [] }, LXX, given).filter((url) => url.startsWith('/xrefs/'));
    expect(of('nt')).toEqual(['/xrefs/jud.json?v=ba9876543210']);
    expect(of('hbo')).toEqual(['/xrefs/ezr.json?v=0123456789ab']);
  });
});
