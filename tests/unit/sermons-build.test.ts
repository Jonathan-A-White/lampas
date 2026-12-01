// scripts/sermons-build.ts, scripts/sermons/osis.ts and scripts/sermons/toml.ts on a 20-row cut of the sermon-index repo's Spurgeon source (tests/fixtures/sermons/);
// never the network: the download is a fake that answers the fixture and records the addresses it was asked for.
import { describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { CANON } from '../../src/data/canon';
import { parseOsisRef } from '../../scripts/sermons/osis';
import { parseToml } from '../../scripts/sermons/toml';
import type { SermonBookFile, SermonIndex } from '../../src/data/sermonIndex';
import type { ThemeBookFile, ThemeIndex } from '../../src/data/themeIndex';
import { rawUrl, runSermonsBuild, sourceFingerprint, themeLicence } from '../../scripts/sermons-build';
import { buildTheme, tidyLabel } from '../../scripts/sermons/themes';
import { videoOf } from '../../src/sermons/video';

const index = JSON.parse(readFileSync('public/data/index.json', 'utf8')) as { books: Array<{ code: string; verses: number[] }> };
const verses = (code: string): readonly number[] | undefined => index.books.find((b) => b.code === code)?.verses;
const ref = (text: string) => parseOsisRef(text, verses);

describe('parseOsisRef: an OSIS reference in Lampas\'s book codes', () => {
  it('reads a verse, a range in a chapter and a range over chapters', () => {
    expect(ref('Rom.5.8')).toEqual({ ok: true, parts: [{ book: 'rom', chapter: 5, from: 8, to: 8 }] });
    expect(ref('Rom.5.1-Rom.5.11')).toEqual({ ok: true, parts: [{ book: 'rom', chapter: 5, from: 1, to: 11 }] });
    expect(ref('Rom.5.12-Rom.6.4')).toEqual({ ok: true, parts: [{ book: 'rom', chapter: 5, from: 12, to: 4, toChapter: 6 }] });
  });

  it('reads a whole chapter and a whole book as their first to their last verse', () => {
    expect(ref('Ps.23')).toEqual({ ok: true, parts: [{ book: 'psa', chapter: 23, from: 1, to: 6 }] });
    expect(ref('Rom.5-Rom.6')).toEqual({ ok: true, parts: [{ book: 'rom', chapter: 5, from: 1, to: 23, toChapter: 6 }] });
    expect(ref('Jude')).toEqual({ ok: true, parts: [{ book: 'jud', chapter: 1, from: 1, to: 25 }] });
    expect(ref('Phlm')).toEqual({ ok: true, parts: [{ book: 'phm', chapter: 1, from: 1, to: 25 }] });
  });

  it('knows each of the 66 books by its OSIS name and by Lampas\'s code, in any case', () => {
    const osis = ['Gen', 'Exod', 'Lev', 'Num', 'Deut', 'Josh', 'Judg', 'Ruth', '1Sam', '2Sam', '1Kgs', '2Kgs', '1Chr', '2Chr', 'Ezra', 'Neh', 'Esth', 'Job', 'Ps', 'Prov', 'Eccl', 'Song', 'Isa', 'Jer', 'Lam', 'Ezek', 'Dan', 'Hos', 'Joel', 'Amos', 'Obad', 'Jonah', 'Mic', 'Nah', 'Hab', 'Zeph', 'Hag', 'Zech', 'Mal', 'Matt', 'Mark', 'Luke', 'John', 'Acts', 'Rom', '1Cor', '2Cor', 'Gal', 'Eph', 'Phil', 'Col', '1Thess', '2Thess', '1Tim', '2Tim', 'Titus', 'Phlm', 'Heb', 'Jas', '1Pet', '2Pet', '1John', '2John', '3John', 'Jude', 'Rev'];
    expect(osis).toHaveLength(66);
    osis.forEach((name, i) => {
      const code = CANON[i].code;
      expect(ref(`${name}.1.1`), name).toMatchObject({ ok: true, parts: [{ book: code, chapter: 1, from: 1, to: 1 }] });
      expect(ref(`${code.toUpperCase()}.1.1`), code).toMatchObject({ ok: true, parts: [{ book: code }] });
    });
  });

  it('lists a book the canon lacks as the reason and leaves the row out', () => {
    expect(ref('Tob.3.1')).toEqual({ ok: false, book: 'Tob', reason: "unknown book 'Tob'" });
    expect(ref('Rom.5.1-Tob.3.1')).toMatchObject({ ok: false, book: 'Tob' });
  });

  it('refuses a chapter or a verse past the end and a range that ends before it starts', () => {
    expect(ref('Rom.17.1')).toMatchObject({ ok: false, reason: expect.stringContaining('chapter') });
    expect(ref('Rom.5.99')).toMatchObject({ ok: false, reason: expect.stringContaining('verse') });
    expect(ref('Rom.5.0')).toMatchObject({ ok: false });
    expect(ref('Rom.5.8-Rom.5.2')).toMatchObject({ ok: false, reason: expect.stringContaining('before') });
    expect(ref('Rom.5.1-11')).toMatchObject({ ok: false });
    expect(ref('')).toMatchObject({ ok: false });
  });

  it('keeps a verse number up to a chapter\'s last verse where the text omits an earlier verse (Acts 8:37 is not in the text, 8:40 is the last)', () => {
    expect(ref('Acts.8.40')).toEqual({ ok: true, parts: [{ book: 'act', chapter: 8, from: 40, to: 40 }] });
    expect(ref('Acts.8.30-Acts.8.40')).toEqual({ ok: true, parts: [{ book: 'act', chapter: 8, from: 30, to: 40 }] });
    expect(ref('Acts.15.36-Acts.15.41')).toMatchObject({ ok: true, parts: [{ book: 'act', chapter: 15, from: 36, to: 41 }] });
    expect(ref('Luke.17.20-Luke.17.37')).toMatchObject({ ok: true, parts: [{ book: 'luk', chapter: 17, from: 20, to: 37 }] });
    expect(ref('Neh.7.73')).toMatchObject({ ok: true });
    // a whole chapter ends at its last verse number, not at the count
    expect(ref('Acts.8')).toEqual({ ok: true, parts: [{ book: 'act', chapter: 8, from: 1, to: 40 }] });
    // a verse truly past the chapter is still refused
    expect(ref('Acts.8.41')).toMatchObject({ ok: false, reason: expect.stringContaining('verse') });
    expect(ref('Acts.15.42')).toMatchObject({ ok: false });
    expect(ref('Luke.17.38')).toMatchObject({ ok: false });
    // a chapter with no omitted verse keeps its count
    expect(ref('Acts.9.44')).toMatchObject({ ok: false });
  });

  it('knows each chapter whose last verse number is past its verse count: the chapters of public/data, all of them', () => {
    const found: Array<[string, number, number]> = [];
    for (const b of index.books) {
      for (let c = 1; c <= b.verses.length; c++) {
        const chapter = JSON.parse(readFileSync(`public/data/${b.code}/${c}.json`, 'utf8')) as { verses: Array<{ n: number }> };
        const last = Math.max(...chapter.verses.map((v) => v.n));
        if (last !== b.verses[c - 1]) found.push([b.code, c, last]);
      }
    }
    expect(found.length).toBeGreaterThan(0);
    for (const [book, chapter, last] of found) {
      expect(ref(`${book}.${chapter}.${last}`), `${book} ${chapter}:${last}`).toMatchObject({ ok: true });
      expect(ref(`${book}.${chapter}.${last + 1}`), `${book} ${chapter}:${last + 1}`).toMatchObject({ ok: false });
    }
  });

  it('splits a range over books into one part for each book it touches, cut at the book\'s ends', () => {
    expect(ref('Rom.16.20-1Cor.1.3')).toEqual({
      ok: true,
      parts: [
        { book: 'rom', chapter: 16, from: 20, to: 24 },
        { book: '1co', chapter: 1, from: 1, to: 3 },
      ],
    });
    const wide = ref('Phlm.1.20-Heb.1.2');
    expect(wide).toEqual({ ok: true, parts: [{ book: 'phm', chapter: 1, from: 20, to: 25 }, { book: 'heb', chapter: 1, from: 1, to: 2 }] });
    const through = ref('2John.1.1-Jude.1.3');
    expect(through).toMatchObject({ ok: true });
    if (through.ok) expect(through.parts.map((p) => p.book)).toEqual(['2jn', '3jn', 'jud']);
    if (through.ok) expect(through.parts[1]).toEqual({ book: '3jn', chapter: 1, from: 1, to: 14 });
  });
});

describe('parseToml: the subset of source.toml', () => {
  it('reads strings, a multi-line string whose backslash-newline joins its lines, booleans and a date', () => {
    const text = [
      '# a comment',
      'id = "a-b"',
      'name = "Spurgeon\'s \\"sermons\\""   # trailing comment',
      'licence = """',
      'One line \\',
      'joined; and \\',
      'another."""',
      'on_by_default = true',
      'added = 2026-11-05',
      'note = "has a # inside"',
    ].join('\n');
    expect(parseToml(text)).toEqual({ id: 'a-b', name: 'Spurgeon\'s "sermons"', licence: 'One line joined; and another.', on_by_default: true, added: '2026-11-05', note: 'has a # inside' });
  });

  it('reads the real fixture\'s licence as CCEL\'s paragraph, in one line', () => {
    const toml = parseToml(readFileSync('tests/fixtures/sermons/spurgeon-20.toml', 'utf8'));
    expect(toml.licence).toMatch(/^CCEL\.org website and special contents copyright 1993-2020 Harry Plantinga\. Most of the editions/);
    expect(toml.licence).toMatch(/Check your local copyright law before copying\.$/);
    expect(String(toml.licence)).not.toMatch(/\\|\n/);
  });

  it('refuses a line it does not understand', () => {
    expect(() => parseToml('id = [1, 2]')).toThrow(/id/);
  });

  it('leaves a [table] and what is under it unread: the sermon-index tool\'s own settings (host_rules) are not the build\'s (mw-qtu3zvz.280.4)', () => {
    const text = ['id = "a"', 'on_by_default = false', '', '# a pause', '[host_rules."biblethinker.org"]', 'delay_ms = 2000', 'agent = "x"'].join('\n');
    expect(parseToml(text)).toEqual({ id: 'a', on_by_default: false });
    expect(() => parseToml('id = "a"\n[host_rules]\nx = [1]')).not.toThrow();
  });
});

const SHA = '0123456789abcdef0123456789abcdef01234567';
const fixtureRows = readFileSync('tests/fixtures/sermons/spurgeon-20.jsonl', 'utf8');
const fixtureToml = readFileSync('tests/fixtures/sermons/spurgeon-20.toml', 'utf8');

function workspace() {
  const dir = mkdtempSync(join(tmpdir(), 'sermons-build-'));
  const configFile = join(dir, 'sources.json');
  writeFileSync(configFile, JSON.stringify({ repo: 'https://github.com/Jonathan-A-White/sermon-index', commit: SHA, sources: ['spurgeon-20'] }));
  const asked: string[] = [];
  const download = async (url: string, dest: string): Promise<void> => {
    asked.push(url);
    const { mkdirSync, writeFileSync: write } = await import('node:fs');
    const { dirname } = await import('node:path');
    mkdirSync(dirname(dest), { recursive: true });
    write(dest, url.endsWith('source.toml') ? fixtureToml : fixtureRows);
  };
  const options = { configFile, rawDir: join(dir, 'raw'), outDir: join(dir, 'out'), download, verses };
  return { dir, asked, options };
}

const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;
const filesUnder = (dir: string): string[] => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name).slice(dir.length + 1)).sort();

describe('runSermonsBuild', () => {
  it('asks raw GitHub for source.toml and rows.jsonl of the pinned commit, once each, and for nothing else', async () => {
    const w = workspace();
    await runSermonsBuild(w.options);
    expect(w.asked).toEqual([rawUrl('https://github.com/Jonathan-A-White/sermon-index', SHA, 'spurgeon-20', 'source.toml'), rawUrl('https://github.com/Jonathan-A-White/sermon-index', SHA, 'spurgeon-20', 'rows.jsonl')]);
    expect(w.asked[0]).toBe(`https://raw.githubusercontent.com/Jonathan-A-White/sermon-index/${SHA}/sources/spurgeon-20/source.toml`);
    await runSermonsBuild(w.options);
    expect(w.asked).toHaveLength(2);
    expect(existsSync(join(w.dir, 'raw'))).toBe(true);
  });

  it('writes index.json with each source\'s licence, credit, counts, books and fingerprint', async () => {
    const w = workspace();
    const result = await runSermonsBuild(w.options);
    const out = readJson<SermonIndex>(join(w.options.outDir, 'index.json'));
    expect(Object.keys(out)).toEqual(['sources']);
    expect(out.sources).toHaveLength(1);
    const [s] = out.sources;
    expect(Object.keys(s)).toEqual(['id', 'name', 'kind', 'licence', 'credit', 'homepage', 'onByDefault', 'rows', 'books', 'fingerprint']);
    expect(s).toMatchObject({
      id: 'spurgeon-20',
      // the fixture's source.toml says on_by_default = false: the key is kept for a source that starts Off (his Logos archives) and left out for one that starts On
      onByDefault: false,
      kind: 'sermons',
      credit: 'Charles Haddon Spurgeon; the Christian Classics Ethereal Library (ccel.org); Spurgeon Gems (spurgeongems.org)',
      homepage: 'https://ccel.org/ccel/spurgeon',
    });
    expect(s.licence).toMatch(/^CCEL\.org website/);
    expect(s.fingerprint).toMatch(/^[0-9a-f]{12}$/);
    // 20 rows, 19 with a preaching text (385 has none)
    expect(s.rows).toBe(19);
    expect(result.sources[0]).toMatchObject({ read: 20, listed: 19, withoutRef: 1, omitted: [] });
    // books in canon order, each a Lampas code
    expect(s.books).toEqual(['num', '1sa', 'psa', 'isa', 'mal', 'luk', 'jhn', 'rom', '1co', '1jn']);
  });

  it('writes the name sources.json gives a source in "names" in place of the one its source.toml has, so a regenerated index keeps it (mw-qtu3zvz.108)', async () => {
    const w = workspace();
    const config = readJson<Record<string, unknown>>(w.options.configFile);
    writeFileSync(w.options.configFile, JSON.stringify({ ...config, names: { 'spurgeon-20': 'Spurgeon’s sermons (renamed here)' } }));
    await runSermonsBuild(w.options);
    expect(readJson<SermonIndex>(join(w.options.outDir, 'index.json')).sources[0]?.name).toBe('Spurgeon’s sermons (renamed here)');
  });

  it('splits the rows by book, in the story\'s row shape, in verse order', async () => {
    const w = workspace();
    await runSermonsBuild(w.options);
    const rom = readJson<SermonBookFile>(join(w.options.outDir, 'spurgeon-20', 'rom.json'));
    expect(Object.keys(rom)).toEqual(['rows']);
    expect(rom.rows.map((r) => `${r.id}@${r.ref.chapter}:${r.ref.from}`)).toEqual(['126@3:24', '3392@5:1', '1191@5:6', '104@5:8', '2544@5:16', '37@5:20', '330@5:21']);
    const row104 = rom.rows.find((r) => r.id === '104');
    expect(row104).toEqual({
      id: '104',
      title: "Love's Commendation",
      ref: { book: 'rom', chapter: 5, from: 8, to: 8 },
      role: 'text',
      url: 'https://ccel.org/ccel/spurgeon/sermons02/sermons02.l.html',
      alt: 'https://www.spurgeongems.org/sermon/chs104.pdf',
      preacher: 'C. H. Spurgeon',
    });
    expect(Object.keys(row104!)).toEqual(['id', 'title', 'ref', 'role', 'url', 'alt', 'preacher']);
    // an exposition has no alt and no date: the keys are left out, not empty
    const jn = readJson<SermonBookFile>(join(w.options.outDir, 'spurgeon-20', '1jn.json'));
    const exposition = jn.rows.find((r) => r.id === '62')!;
    expect(exposition.ref).toEqual({ book: '1jn', chapter: 3, from: 1, to: 10 });
    expect('alt' in exposition).toBe(false);
    expect('date' in exposition).toBe(false);
  });

  it('puts a row of a range over books under each book it touches, and leaves out a book the canon lacks, saying so', async () => {
    const w = workspace();
    const extra = [
      JSON.stringify({ id: '9001', title: 'Over a book', ref: 'Rom.16.20-1Cor.1.3', url: 'https://ccel.org/x', date: '1860-02-03' }),
      JSON.stringify({ id: '9002', title: 'Apocrypha', ref: 'Tob.3.1', url: 'https://ccel.org/y' }),
      JSON.stringify({ id: '9003', title: 'A chapter', ref: 'Ps.23', url: 'https://ccel.org/z', cited: ['John.3.16'] }),
    ].join('\n');
    const { mkdirSync } = await import('node:fs');
    const { dirname } = await import('node:path');
    const download = async (url: string, dest: string) => {
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, url.endsWith('source.toml') ? fixtureToml : `${fixtureRows}\n${extra}\n`);
    };
    const result = await runSermonsBuild({ ...w.options, download });
    expect(result.sources[0].omitted).toEqual([{ id: '9002', ref: 'Tob.3.1', reason: "unknown book 'Tob'" }]);
    const rom = readJson<SermonBookFile>(join(w.options.outDir, 'spurgeon-20', 'rom.json'));
    const co = readJson<SermonBookFile>(join(w.options.outDir, 'spurgeon-20', '1co.json'));
    expect(rom.rows.find((r) => r.id === '9001')).toMatchObject({ ref: { book: 'rom', chapter: 16, from: 20, to: 24 }, date: '1860-02-03' });
    expect(co.rows.find((r) => r.id === '9001')).toMatchObject({ ref: { book: '1co', chapter: 1, from: 1, to: 3 } });
    const psa = readJson<SermonBookFile>(join(w.options.outDir, 'spurgeon-20', 'psa.json'));
    expect(psa.rows.find((r) => r.id === '9003')!.ref).toEqual({ book: 'psa', chapter: 23, from: 1, to: 6 });
    // the cited reference is left out of this story: John gets no row for 9003
    const jhn = readJson<SermonBookFile>(join(w.options.outDir, 'spurgeon-20', 'jhn.json'));
    expect(jhn.rows.some((r) => r.id === '9003')).toBe(false);
    expect(existsSync(join(w.options.outDir, 'spurgeon-20', 'tob.json'))).toBe(false);
  });

  it('writes the same bytes on a second run, touches nothing, and removes a file an earlier run left', async () => {
    const w = workspace();
    const first = await runSermonsBuild(w.options);
    expect(first.written).toBeGreaterThan(0);
    const before = filesUnder(w.options.outDir).map((f) => [f, readFileSync(join(w.options.outDir, f), 'utf8')]);
    writeFileSync(join(w.options.outDir, 'spurgeon-20', 'gen.json'), '{"rows":[]}');
    writeFileSync(join(w.options.outDir, 'old-source.json'), '{}');
    const second = await runSermonsBuild(w.options);
    expect(second.written).toBe(2); // the two it removed
    expect((await runSermonsBuild(w.options)).written).toBe(0);
    expect(filesUnder(w.options.outDir).map((f) => [f, readFileSync(join(w.options.outDir, f), 'utf8')])).toEqual(before);
  });

  it('fails, naming the source, for a source id that is not in the repo\'s files', async () => {
    const w = workspace();
    const download = async () => {
      throw new Error('404');
    };
    await expect(runSermonsBuild({ ...w.options, download })).rejects.toThrow(/spurgeon-20/);
  });

  it('gives every file a size the story can quote: gzipped per source', async () => {
    const w = workspace();
    const result = await runSermonsBuild(w.options);
    const all = filesUnder(w.options.outDir).filter((f) => f.startsWith('spurgeon-20/'));
    const gz = gzipSync(Buffer.concat(all.map((f) => readFileSync(join(w.options.outDir, f))))).length;
    expect(result.sources[0].gzipBytes).toBeGreaterThan(0);
    expect(result.sources[0].gzipBytes).toBeLessThan(gz * 2);
  });
});

describe('sourceFingerprint', () => {
  const rows = (title: string): Map<string, SermonBookFile> => new Map([['rom', { rows: [{ id: '1', title, ref: { book: 'rom', chapter: 1, from: 1, to: 1 }, role: 'text', url: 'https://x' }] }]]);

  it('is the first 12 hex of a SHA-256 over the source\'s book files, the same for the same rows', () => {
    expect(sourceFingerprint(rows('A'))).toMatch(/^[0-9a-f]{12}$/);
    expect(sourceFingerprint(rows('A'))).toBe(sourceFingerprint(rows('A')));
  });

  it('changes with a title, with a book\'s name, and with the books held', () => {
    expect(sourceFingerprint(rows('A'))).not.toBe(sourceFingerprint(rows('B')));
    const other = new Map([['mat', rows('A').get('rom')!]]);
    expect(sourceFingerprint(other)).not.toBe(sourceFingerprint(rows('A')));
    const two = rows('A');
    two.set('mat', two.get('rom')!);
    expect(sourceFingerprint(two)).not.toBe(sourceFingerprint(rows('A')));
  });
});

// The theme sources (mw-qtu3zvz.4): three topics in the sermon-index repo's themes-tcr1934 shape, built into public/themes by the same run.
const themeFile = (suffix: string): string => readFileSync(`tests/fixtures/sermons/tcr-three${suffix}`, 'utf8');
const THEME_FILES: Record<string, string> = { 'source.toml': themeFile('.toml'), 'topics.jsonl': themeFile('.topics.jsonl'), 'links.jsonl': themeFile('.jsonl') };

function themeWorkspace() {
  const w = workspace();
  writeFileSync(w.options.configFile, JSON.stringify({ repo: 'https://github.com/Jonathan-A-White/sermon-index', commit: SHA, sources: ['spurgeon-20'], themes: ['themes-three'] }));
  const asked: string[] = [];
  const download = async (url: string, dest: string): Promise<void> => {
    asked.push(url);
    const { mkdirSync, writeFileSync: write } = await import('node:fs');
    const { dirname } = await import('node:path');
    mkdirSync(dirname(dest), { recursive: true });
    const file = url.slice(url.lastIndexOf('/') + 1);
    write(dest, url.includes('/themes-three/') ? THEME_FILES[file] : file === 'source.toml' ? fixtureToml : fixtureRows);
  };
  return { ...w, asked, options: { ...w.options, download, themesOutDir: join(w.dir, 'themes') } };
}

describe('runSermonsBuild: the theme sources', () => {
  it('asks for the three files of a theme source at the pinned commit, once, and writes nothing to themes when none is listed', async () => {
    const w = themeWorkspace();
    await runSermonsBuild(w.options);
    for (const file of ['source.toml', 'topics.jsonl', 'links.jsonl'] as const) expect(w.asked).toContain(rawUrl('https://github.com/Jonathan-A-White/sermon-index', SHA, 'themes-three', file));
    expect(w.asked).toContain(`https://raw.githubusercontent.com/Jonathan-A-White/sermon-index/${SHA}/sources/themes-three/topics.jsonl`);
    const count = w.asked.length;
    await runSermonsBuild(w.options);
    expect(w.asked).toHaveLength(count);
    const bare = workspace();
    await runSermonsBuild({ ...bare.options, themesOutDir: join(bare.dir, 'themes') });
    expect(existsSync(join(bare.dir, 'themes'))).toBe(false);
  });

  it('writes index.json {sources: [{id, name, licence, credit, homepage, topics, links, books, fingerprint}]}', async () => {
    const w = themeWorkspace();
    const result = await runSermonsBuild(w.options);
    const out = readJson<ThemeIndex>(join(w.options.themesOutDir, 'index.json'));
    expect(Object.keys(out)).toEqual(['sources']);
    expect(out.sources).toHaveLength(1);
    const [s] = out.sources;
    expect(Object.keys(s)).toEqual(['id', 'name', 'licence', 'credit', 'homepage', 'topics', 'links', 'books', 'fingerprint']);
    expect(s).toMatchObject({ id: 'themes-three', name: 'Three topics (a fixture)', credit: 'The tests of Lampas', homepage: 'https://themes-three.test', topics: 3, links: 10 });
    expect(s.licence).toBe('DistributionLicense=Public Domain');
    expect(s.books).toEqual(['psa', 'jhn', 'rom', 'heb', '1jn', 'lev'].sort((a, b) => CANON.findIndex((c) => c.code === a) - CANON.findIndex((c) => c.code === b)));
    expect(s.fingerprint).toMatch(/^[0-9a-f]{12}$/);
    expect(result.themes[0]).toMatchObject({ id: 'themes-three', read: 4, listed: 3 });
    expect(result.themes[0].omitted).toEqual([
      { topic: 'love-hatred', ref: 'Rom.16.25', reason: expect.stringContaining('verse') },
      { topic: 'shepherd', ref: 'Tob.3.1', reason: "unknown book 'Tob'" },
    ]);
  });

  it('strips the stray punctuation and spaces a module leaves on a topic or part label (mw-qtu3zvz.51)', () => {
    const topics = '{"id":"t","label":" Church, The ","parts":[{"n":1,"label":"Of Believers,"},{"n":2,"label":"Facts concerning:"},{"n":3,"label":" Sacraments of ; "}]}\n';
    const links = [1, 2, 3].map((n) => `{"topic":"t","part":${n},"ref":"Rom.5.${n}"}`).join('\n');
    const { files } = buildTheme('stray', topics, links, (book) => (book === 'rom' ? Array(16).fill(40) : undefined));
    const [topic] = files.get('rom')!.topics;
    expect(topic.label).toBe('Church, The');
    expect(topic.parts.map((p) => p.label)).toEqual(['Of Believers', 'Facts concerning', 'Sacraments of']);
  });

  it('writes a book file of {topics: [{id, label, parts, verses, books}], links: [{topic, part, ref}]} for that book\'s links', async () => {
    const w = themeWorkspace();
    await runSermonsBuild(w.options);
    const rom = readJson<ThemeBookFile>(join(w.options.themesOutDir, 'themes-three', 'rom.json'));
    expect(Object.keys(rom)).toEqual(['topics', 'links']);
    // the topics with a link in Romans, in the source's order; a topic's parts are the ones Romans uses; `verses` is the topic's whole (all books, a verse once); `books` where its links are
    expect(rom.topics).toEqual([
      { id: 'atonement', label: 'Atonement', parts: [{ n: 1, label: 'Doctrine of' }], verses: 8, books: ['lev', 'rom', 'heb'] },
      { id: 'love-hatred', label: 'Love-Hatred', parts: [{ n: 4, label: 'Of God' }], verses: 3, books: ['jhn', 'rom', '1jn'] },
      { id: 'shepherd', label: 'Shepherd', parts: [], verses: 26, books: ['psa', 'jhn', 'rom'] },
    ]);
    expect(Object.keys(rom.topics[0])).toEqual(['id', 'label', 'parts', 'verses', 'books']);
    // a range over chapters keeps its chapters; a link to the whole topic has no part; a repeated link is written once
    expect(rom.links).toEqual([
      { topic: 'atonement', part: 1, ref: '5.11' },
      { topic: 'atonement', part: 1, ref: '5.9' },
      { topic: 'love-hatred', part: 4, ref: '5.8' },
      { topic: 'shepherd', ref: '5.12-6.4' },
    ]);
    const heb = readJson<ThemeBookFile>(join(w.options.themesOutDir, 'themes-three', 'heb.json'));
    expect(heb.links).toEqual([{ topic: 'atonement', part: 1, ref: '9.12' }]);
    const psa = readJson<ThemeBookFile>(join(w.options.themesOutDir, 'themes-three', 'psa.json'));
    expect(psa.links).toEqual([{ topic: 'shepherd', ref: '23.1-6' }]);
    expect(existsSync(join(w.options.themesOutDir, 'themes-three', 'tob.json'))).toBe(false);
  });

  it('carries `books` only for a topic of at most 300 verses, since the sheet joins no other', async () => {
    const w = themeWorkspace();
    const wide = THEME_FILES['links.jsonl'] + '{"topic":"empty-topic","ref":"Gen.1-Gen.12"}\n{"topic":"empty-topic","ref":"Exod.1-Exod.40"}\n{"topic":"empty-topic","ref":"Lev.1-Lev.27"}\n{"topic":"empty-topic","ref":"Rom.5.8"}\n';
    const { mkdirSync } = await import('node:fs');
    const { dirname } = await import('node:path');
    const download = async (url: string, dest: string) => {
      mkdirSync(dirname(dest), { recursive: true });
      const file = url.slice(url.lastIndexOf('/') + 1);
      writeFileSync(dest, url.includes('/themes-three/') ? (file === 'links.jsonl' ? wide : THEME_FILES[file]) : file === 'source.toml' ? fixtureToml : fixtureRows);
    };
    await runSermonsBuild({ ...w.options, download });
    const rom = readJson<ThemeBookFile>(join(w.options.themesOutDir, 'themes-three', 'rom.json'));
    const topic = rom.topics.find((t) => t.id === 'empty-topic')!;
    expect(topic.verses).toBeGreaterThan(300);
    expect('books' in topic).toBe(false);
  });

  it('writes the same bytes on a second run, and removes a file an earlier run left', async () => {
    const w = themeWorkspace();
    const first = await runSermonsBuild(w.options);
    expect(first.written).toBeGreaterThan(0);
    const before = filesUnder(w.options.themesOutDir).map((f) => [f, readFileSync(join(w.options.themesOutDir, f), 'utf8')]);
    expect(before.map(([f]) => f)).toContain('index.json');
    writeFileSync(join(w.options.themesOutDir, 'themes-three', 'gen.json'), '{"topics":[],"links":[]}');
    const second = await runSermonsBuild(w.options);
    expect(second.written).toBe(1);
    expect((await runSermonsBuild(w.options)).written).toBe(0);
    expect(filesUnder(w.options.themesOutDir).map((f) => [f, readFileSync(join(w.options.themesOutDir, f), 'utf8')])).toEqual(before);
  });

  it('refuses a theme source whose kind is not themes, and a sermon source listed as a theme', async () => {
    const w = themeWorkspace();
    writeFileSync(w.options.configFile, JSON.stringify({ repo: 'https://github.com/Jonathan-A-White/sermon-index', commit: SHA, sources: ['spurgeon-20'], themes: ['spurgeon-20'] }));
    await expect(runSermonsBuild(w.options)).rejects.toThrow(/spurgeon-20.*themes/);
  });

  it('fingerprints the theme source\'s book files, and changes with a link', () => {
    const files = (ref: string): Map<string, ThemeBookFile> => new Map([['rom', { topics: [{ id: 'a', label: 'A', parts: [], verses: 1 }], links: [{ topic: 'a', ref }] }]]);
    expect(sourceFingerprint(files('5.8'))).toMatch(/^[0-9a-f]{12}$/);
    expect(sourceFingerprint(files('5.8'))).toBe(sourceFingerprint(files('5.8')));
    expect(sourceFingerprint(files('5.8'))).not.toBe(sourceFingerprint(files('5.9')));
  });
});

describe('themeLicence: the licence line index.json keeps', () => {
  it('is the module\'s DistributionLicense line alone, so the About line\'s trademark stays out of the files the app reads', () => {
    expect(themeLicence('DistributionLicense=Public Domain\nAbout=A history, under the trademark of "X".')).toBe('DistributionLicense=Public Domain');
    expect(themeLicence('Public domain, said in a sentence.')).toBe('Public domain, said in a sentence.');
  });
});

// A label is kept as a sentence reads (mw-qtu3zvz.51 the ends, mw-qtu3zvz.61 the middle): the module joined a part to its topic with a comma and a colon, and a colon and a colon.
describe('tidyLabel', () => {
  it('drops the module\'s ending , ; : and spaces', () => {
    expect(tidyLabel('Fear of God,')).toBe('Fear of God');
    expect(tidyLabel('  Faith ;: ')).toBe('Faith');
  });

  it('keeps one colon where a comma or colon came before it inside a label', () => {
    expect(tidyLabel('Fear of God,: Enjoined')).toBe('Fear of God: Enjoined');
    expect(tidyLabel('Gifts, Divine,: Diversity of')).toBe('Gifts, Divine: Diversity of');
    expect(tidyLabel('Examples of afflicted Saints:: Apostles')).toBe('Examples of afflicted Saints: Apostles');
    expect(tidyLabel('Afflictions;: Of Ministers')).toBe('Afflictions: Of Ministers');
  });

  it('leaves a lone comma or colon, and a clean label, as it is', () => {
    expect(tidyLabel('Gifts, Divine: Diversity of')).toBe('Gifts, Divine: Diversity of');
    expect(tidyLabel('Love of God')).toBe('Love of God');
  });
});

describe('runSermonsBuild: the lifebible-ttb source (mw-qtu3zvz.280.3)', () => {
  const toml = readFileSync('tests/fixtures/sermons/lifebible-ttb.toml', 'utf8');
  const rows = readFileSync('tests/fixtures/sermons/lifebible-ttb-3.jsonl', 'utf8');
  function lifebible() {
    const dir = mkdtempSync(join(tmpdir(), 'sermons-build-'));
    const configFile = join(dir, 'sources.json');
    writeFileSync(configFile, JSON.stringify({ repo: 'https://github.com/Jonathan-A-White/sermon-index', commit: SHA, sources: ['lifebible-ttb'], names: { 'lifebible-ttb': 'Life Bible Ministry: Through the Bible' } }));
    const download = async (url: string, dest: string): Promise<void> => {
      const { mkdirSync, writeFileSync: write } = await import('node:fs');
      const { dirname } = await import('node:path');
      mkdirSync(dirname(dest), { recursive: true });
      write(dest, url.endsWith('source.toml') ? toml : rows);
    };
    return { dir, options: { configFile, rawDir: join(dir, 'raw'), outDir: join(dir, 'out'), download, verses } };
  }

  it('lists the source Off to start with its credit, home page and name, and one file for each book its three teachings touch', async () => {
    const w = lifebible();
    const result = await runSermonsBuild(w.options);
    const [s] = readJson<SermonIndex>(join(w.options.outDir, 'index.json')).sources;
    expect(s).toMatchObject({
      id: 'lifebible-ttb',
      name: 'Life Bible Ministry: Through the Bible',
      kind: 'sermons',
      onByDefault: false,
      credit: 'Pastor Paul LeBoutillier, Life Bible Ministry (lifebibleministry.com)',
      homepage: 'https://www.lifebibleministry.com/through-the-bible',
      rows: 3,
      books: ['neh', 'isa', 'mat'],
    });
    expect(result.sources[0]).toMatchObject({ read: 3, listed: 3, withoutRef: 0, omitted: [] });
    expect(filesUnder(w.options.outDir)).toEqual(['index.json', 'lifebible-ttb/isa.json', 'lifebible-ttb/mat.json', 'lifebible-ttb/neh.json']);
  });

  it('writes the page as the row\'s url and the video as its alt, over the chapters the teaching spans', async () => {
    const w = lifebible();
    await runSermonsBuild(w.options);
    const isa = readJson<SermonBookFile>(join(w.options.outDir, 'lifebible-ttb', 'isa.json'));
    expect(isa.rows).toEqual([
      {
        id: 'isaiah.1',
        title: 'Isaiah 1-4:1: God confronts the Kingdom of Judah',
        ref: { book: 'isa', chapter: 1, from: 1, to: 1, toChapter: 4 },
        role: 'text',
        url: 'https://www.lifebibleministry.com/through-the-bible/isaiah/1',
        alt: 'https://www.youtube.com/watch?v=ynUYAm1-W6k',
        preacher: 'Pastor Paul LeBoutillier',
      },
    ]);
  });
});

describe('runSermonsBuild: the biblethinker source (mw-qtu3zvz.280.4)', () => {
  const toml = readFileSync('tests/fixtures/sermons/biblethinker.toml', 'utf8');
  const rows = readFileSync('tests/fixtures/sermons/biblethinker-3.jsonl', 'utf8');
  function biblethinker() {
    const dir = mkdtempSync(join(tmpdir(), 'sermons-build-'));
    const configFile = join(dir, 'sources.json');
    writeFileSync(configFile, JSON.stringify({ repo: 'https://github.com/Jonathan-A-White/sermon-index', commit: SHA, sources: ['biblethinker'], names: { biblethinker: 'Bible Thinker: Mike Winger' } }));
    const download = async (url: string, dest: string): Promise<void> => {
      const { mkdirSync, writeFileSync: write } = await import('node:fs');
      const { dirname } = await import('node:path');
      mkdirSync(dirname(dest), { recursive: true });
      write(dest, url.endsWith('source.toml') ? toml : rows);
    };
    return { dir, options: { configFile, rawDir: join(dir, 'raw'), outDir: join(dir, 'out'), download, verses } };
  }

  it('lists the source Off to start with its credit and home page, and one file for each book its three posts touch', async () => {
    const w = biblethinker();
    const result = await runSermonsBuild(w.options);
    const [s] = readJson<SermonIndex>(join(w.options.outDir, 'index.json')).sources;
    expect(s).toMatchObject({
      id: 'biblethinker',
      name: 'Bible Thinker: Mike Winger',
      kind: 'sermons',
      onByDefault: false,
      credit: 'Mike Winger, Bible Thinker (biblethinker.org)',
      homepage: 'https://biblethinker.org/mark/',
      rows: 3,
    });
    expect([...(s?.books ?? [])].sort()).toEqual(['1pe', 'mrk', 'rom']);
    expect(result.sources[0]).toMatchObject({ read: 3, listed: 3, withoutRef: 0, omitted: [] });
    expect(filesUnder(w.options.outDir)).toEqual(['1pe.json', 'mrk.json', 'rom.json'].map((f) => `biblethinker/${f}`).concat('index.json').sort());
  });

  it('names the source as the sermon-index repository\'s source.toml at the pinned commit does, where sources.json gives no name (mw-qtu3zvz.280.14)', async () => {
    const w = biblethinker();
    writeFileSync(w.options.configFile, JSON.stringify({ repo: 'https://github.com/Jonathan-A-White/sermon-index', commit: SHA, sources: ['biblethinker'] }));
    await runSermonsBuild(w.options);
    const [s] = readJson<SermonIndex>(join(w.options.outDir, 'index.json')).sources;
    expect(s?.name).toBe('Bible Thinker: Mike Winger\'s teachings');
  });

  it('writes the post as the row\'s url and the YouTube video as its alt, for 1 Peter 1:3-7', async () => {
    const w = biblethinker();
    await runSermonsBuild(w.options);
    const pe = readJson<SermonBookFile>(join(w.options.outDir, 'biblethinker', '1pe.json'));
    expect(pe.rows).toEqual([
      {
        id: 'hope-in-grief-born-again-jesus-resurrection-1-peter-13-7',
        title: 'Hope in Grief, Born Again, Jesus’ Resurrection: 1 Peter 1:3-7',
        ref: { book: '1pe', chapter: 1, from: 3, to: 7 },
        role: 'text',
        url: 'https://biblethinker.org/hope-in-grief-born-again-jesus-resurrection-1-peter-13-7/',
        alt: 'https://www.youtube.com/watch?v=n-0M1f1iJ5Y',
        preacher: 'Mike Winger',
        date: '2015-09-15',
      },
    ]);
  });
});

describe('runSermonsBuild: the clarkson-works source (mw-qtu3zvz.280.16)', () => {
  const toml = readFileSync('tests/fixtures/sermons/clarkson-works.toml', 'utf8');
  const rows = readFileSync('tests/fixtures/sermons/clarkson-works-3.jsonl', 'utf8');
  function clarkson(names?: Record<string, string>) {
    const dir = mkdtempSync(join(tmpdir(), 'sermons-build-'));
    const configFile = join(dir, 'sources.json');
    writeFileSync(configFile, JSON.stringify({ repo: 'https://github.com/Jonathan-A-White/sermon-index', commit: SHA, sources: ['clarkson-works'], ...(names ? { names } : {}) }));
    const download = async (url: string, dest: string): Promise<void> => {
      const { mkdirSync, writeFileSync: write } = await import('node:fs');
      const { dirname } = await import('node:path');
      mkdirSync(dirname(dest), { recursive: true });
      write(dest, url.endsWith('source.toml') ? toml : rows);
    };
    return { dir, options: { configFile, rawDir: join(dir, 'raw'), outDir: join(dir, 'out'), download, verses } };
  }

  it('lists the source On to start with its licence, its credit and the Archive item it links to, and one file for each book its three sermons touch', async () => {
    const w = clarkson();
    const result = await runSermonsBuild(w.options);
    const [s] = readJson<SermonIndex>(join(w.options.outDir, 'index.json')).sources;
    expect(s).toMatchObject({
      id: 'clarkson-works',
      kind: 'sermons',
      credit: expect.stringContaining('David Clarkson; Internet Archive'),
      homepage: 'https://archive.org/details/practicalworksof01clar',
      rows: 3,
    });
    expect(s?.name).toBe('David Clarkson\'s sermons (Practical Works, 1864-65; Internet Archive)');
    expect(s?.onByDefault).toBeUndefined(); // on_by_default = true: the index carries the key only for Off
    expect(s?.licence).toContain('Access to the Archive');
    expect([...(s?.books ?? [])].sort()).toEqual(['eph', 'heb', 'rev']);
    expect(result.sources[0]).toMatchObject({ read: 3, listed: 3, withoutRef: 0, omitted: [] });
    expect(filesUnder(w.options.outDir)).toEqual(['eph.json', 'heb.json', 'rev.json'].map((f) => `clarkson-works/${f}`).concat('index.json').sort());
  });

  it('writes the Archive\'s reader page as the row\'s url and no alt, for Hebrews 11:13, and keeps no sentence of the notes', async () => {
    const w = clarkson();
    await runSermonsBuild(w.options);
    const heb = readJson<SermonBookFile>(join(w.options.outDir, 'clarkson-works', 'heb.json'));
    expect(heb.rows).toEqual([
      {
        id: 'v1-p238',
        title: 'Of Dying in Faith',
        ref: { book: 'heb', chapter: 11, from: 13, to: 13 },
        role: 'text',
        url: 'https://archive.org/details/practicalworksof01clar/page/n267',
        preacher: 'David Clarkson',
      },
    ]);
  });

  it('names the source as sources.json says where it does, and as source.toml does where it does not', async () => {
    const w = clarkson({ 'clarkson-works': 'David Clarkson\'s sermons' });
    await runSermonsBuild(w.options);
    expect(readJson<SermonIndex>(join(w.options.outDir, 'index.json')).sources[0]?.name).toBe('David Clarkson\'s sermons');
  });
});

describe('runSermonsBuild: the allennolan source (mw-qtu3zvz.280.19)', () => {
  const toml = readFileSync('tests/fixtures/sermons/allennolan.toml', 'utf8');
  const rows = readFileSync('tests/fixtures/sermons/allennolan-3.jsonl', 'utf8');
  function allennolan() {
    const dir = mkdtempSync(join(tmpdir(), 'sermons-build-'));
    const configFile = join(dir, 'sources.json');
    writeFileSync(configFile, JSON.stringify({ repo: 'https://github.com/Jonathan-A-White/sermon-index', commit: SHA, sources: ['allennolan'], names: { allennolan: 'Allen Nolan' } }));
    const download = async (url: string, dest: string): Promise<void> => {
      const { mkdirSync, writeFileSync: write } = await import('node:fs');
      const { dirname } = await import('node:path');
      mkdirSync(dirname(dest), { recursive: true });
      write(dest, url.endsWith('source.toml') ? toml : rows);
    };
    return { dir, options: { configFile, rawDir: join(dir, 'raw'), outDir: join(dir, 'out'), download, verses } };
  }

  it('lists the source Off to start with its credit and his YouTube channel, and one file for each book its three videos touch', async () => {
    const w = allennolan();
    const result = await runSermonsBuild(w.options);
    const [s] = readJson<SermonIndex>(join(w.options.outDir, 'index.json')).sources;
    expect(s).toMatchObject({
      id: 'allennolan',
      name: 'Allen Nolan',
      kind: 'sermons',
      onByDefault: false,
      credit: 'Pastor Allen Nolan; his YouTube channel @allennolan',
      homepage: 'https://www.youtube.com/@allennolan',
      rows: 3,
    });
    expect([...(s?.books ?? [])].sort()).toEqual(['1co', 'amo', 'rev']);
    expect(result.sources[0]).toMatchObject({ read: 3, listed: 3, withoutRef: 0, omitted: [] });
    expect(filesUnder(w.options.outDir)).toEqual(['1co.json', 'amo.json', 'rev.json'].map((f) => `allennolan/${f}`).concat('index.json').sort());
  });

  it('writes a row of the Olivet Discourse series, whose passage is in a book no playlist is named by, under that book (mw-qtu3zvz.280.24)', async () => {
    const w = allennolan();
    const series = readFileSync('tests/fixtures/sermons/allennolan-series.jsonl', 'utf8');
    w.options.download = async (url: string, dest: string): Promise<void> => {
      const { mkdirSync, writeFileSync: write } = await import('node:fs');
      const { dirname } = await import('node:path');
      mkdirSync(dirname(dest), { recursive: true });
      write(dest, url.endsWith('source.toml') ? toml : series);
    };
    await runSermonsBuild(w.options);
    const th = readJson<SermonBookFile>(join(w.options.outDir, 'allennolan', '1th.json'));
    expect(th.rows).toEqual([
      {
        id: '5-ooj8FrQGQ',
        title: 'What Did Jesus Say About the End Times? The Olivet Discourse 1 | Pastor Allen Nolan Sermon',
        ref: { book: '1th', chapter: 4, from: 13, to: 18 },
        role: 'text',
        url: 'https://www.youtube.com/watch?v=5-ooj8FrQGQ',
        preacher: 'Allen Nolan',
        date: '2023-06-09',
      },
    ]);
    expect(videoOf(th.rows[0].url)).toEqual({ kind: 'youtube', id: '5-ooj8FrQGQ' });
  });

  it('writes the 16 videos of the Olivet Discourse series that carry the series text under Matthew 24, whole chapter, and the 2 with a passage of their own under theirs (mw-qtu3zvz.280.27)', async () => {
    const w = allennolan();
    const olivet = readFileSync('tests/fixtures/sermons/allennolan-olivet-18.jsonl', 'utf8');
    w.options.download = async (url: string, dest: string): Promise<void> => {
      const { mkdirSync, writeFileSync: write } = await import('node:fs');
      const { dirname } = await import('node:path');
      mkdirSync(dirname(dest), { recursive: true });
      write(dest, url.endsWith('source.toml') ? toml : olivet);
    };
    const result = await runSermonsBuild(w.options);
    expect(result.sources[0]).toMatchObject({ read: 18, listed: 18, withoutRef: 0, omitted: [] });
    const mt = readJson<SermonBookFile>(join(w.options.outDir, 'allennolan', 'mat.json'));
    expect(mt.rows).toHaveLength(16);
    const antichrist = mt.rows.find((r) => r.id === 'FIaVp4BS03s');
    expect(antichrist).toEqual({
      id: 'FIaVp4BS03s',
      title: 'The Antichrist: Jesus and the End Times Bible Study 6 | Pastor Allen Nolan Sermon',
      ref: { book: 'mat', chapter: 24, from: 1, to: 51 },
      role: 'text',
      url: 'https://www.youtube.com/watch?v=FIaVp4BS03s',
      preacher: 'Allen Nolan',
      date: '2023-08-09',
    });
    expect(videoOf(antichrist!.url)).toEqual({ kind: 'youtube', id: 'FIaVp4BS03s' });
    expect(readJson<SermonBookFile>(join(w.options.outDir, 'allennolan', '1th.json')).rows).toHaveLength(1);
    expect(readJson<SermonBookFile>(join(w.options.outDir, 'allennolan', '2th.json')).rows).toHaveLength(1);
  });

  it('writes the YouTube watch address as the row\'s url, which the player plays, for Amos 1:11-12', async () => {
    const w = allennolan();
    await runSermonsBuild(w.options);
    const amo = readJson<SermonBookFile>(join(w.options.outDir, 'allennolan', 'amo.json'));
    expect(amo.rows).toEqual([
      {
        id: 'UitRgN_bX3c',
        title: 'Book of Amos In-Depth Bible Study 10: 4 Sins of EDOM | Pastor Allen Nolan Sermon',
        ref: { book: 'amo', chapter: 1, from: 11, to: 12 },
        role: 'text',
        url: 'https://www.youtube.com/watch?v=UitRgN_bX3c',
        preacher: 'Allen Nolan',
        date: '2018-11-13',
      },
    ]);
    expect(videoOf(amo.rows[0].url)).toEqual({ kind: 'youtube', id: 'UitRgN_bX3c' });
  });
});
