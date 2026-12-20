// tests/unit/no-hand-built-reference.test.ts — a reference built by hand from a book's name names one psalm's verse 'Psalms 23:1' where the app's own name is 'Psalm 23:1' (mw-fnvjof.17.496,
// folding .485 .486 .488). Every template in src/ that joins a book's name, title or book to a chapter and verse, or a title to a verse, goes through referenceName (src/data/books.ts), or titleOfOne
// (its alias in src/data/passage.ts), on its own line or where the name it joins was made in the same file; or it is in ALLOWED below with its reason. A new site that joins a name to a verse
// fails here until it does one of the two. A whole chapter ('Psalms 23') keeps the book's name and is not looked at.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** A line of src/ the rule lets through without referenceName: file, a snippet of the line, why. An entry that matches no line fails (it is stale). */
const ALLOWED: readonly { file: string; snippet: string; why: string }[] = [
  { file: 'src/data/passage.ts', snippet: '`${title}:${unitId(unit)}`', why: 'unitReference takes a title its callers name through titleOfOne / referenceName (useReadChecks, VerseView, diagram/request)' },
  { file: 'src/data/rp2026English.ts', snippet: '`${book} ${chapter}:${verse}`', why: 'a lookup key into the 2026 edition table, which spells the book as the table does (the New Testament only)' },
  { file: 'src/handsFree/passage.ts', snippet: 'readPlace(`${name} ${chapter}:${verse}`)', why: 'text handed to the reference reader to be parsed, as he said it; nothing is shown' },
  { file: 'src/markdown/verseLinks.ts', snippet: 'placeOf(verse === undefined', why: 'text handed to placeOf to be parsed, as the tutor wrote it; nothing is shown' },
  { file: 'src/markdown/verseLinks.ts', snippet: 'leaning(text, at, itemEnd', why: 'text handed to the reference reader to be parsed, as the tutor wrote it; nothing is shown' },
  { file: 'src/markdown/verseLinks.ts', snippet: 'leaning(text, ev.start, end', why: 'text handed to the reference reader to be parsed, as the tutor wrote it; nothing is shown' },
  { file: 'src/reader/useNotReadyName.ts', snippet: '`${book}:${chapter}:${name}:${online}`', why: 'a cache key, never shown' },
  { file: 'src/xrefs/print.ts', snippet: '`${name} ${first.chapter}:', why: "the chip's name is the short book name ('Ps 136:1-26', shortBooks), which has no plural to fix; the card it opens is headed through referenceName (passageCard)" },
  { file: 'src/services/talk.ts', snippet: '`${scope.title}:${unitId(scope.verse)}`', why: "scope.title heads the tutor's question and the memory keys of kept notes; naming it 'Psalm' there needs the migration of notes kept under 'Psalms 23:1' (tests/unit/read-check-psalm-name.test.ts); reported, not fixed in mw-fnvjof.17.496" },
];

const HIT = /\$\{[^}]*(name|title|book)[^}]*\}[ :]\$\{/;
/** Joins a name to a verse: a ':' then an interpolation, or an interpolation of a chapter or verse then ':'. */
const JOINS_A_VERSE = /:\$\{|\$\{[^}]*(chapter|verse)[^}]*\}:/;
const NAMED = /referenceName|titleOfOne/;

function sources(): string[] {
  return execFileSync('git', ['ls-files', '--', 'src'], { encoding: 'utf8' }).split('\n').filter((f) => /\.tsx?$/.test(f));
}

/** The first interpolated name of the template, 'name' of `${name} ${chapter}:${verse}`, or 'nameOf' of `${nameOf(book)} ...`. */
const joinedName = (line: string): string | undefined => /\$\{\s*([A-Za-z_][\w]*)/.exec(line.slice(line.search(HIT)))?.[1];

/** Whether the name the line joins was made through referenceName / titleOfOne on a line of the file that sets it. */
const madeNamed = (text: string, ident: string): boolean => new RegExp(`(?:const|let)\\s+${ident}\\b[^\\n]*(?:${NAMED.source})`).test(text);

describe('a reference built by hand from a book’s name goes through referenceName (mw-fnvjof.17.496)', () => {
  const found: { file: string; n: number; line: string; text: string }[] = [];
  for (const file of sources()) {
    const text = readFileSync(file, 'utf8');
    text.split('\n').forEach((line, i) => {
      if (HIT.test(line) && JOINS_A_VERSE.test(line)) found.push({ file, n: i + 1, line, text });
    });
  }

  it('finds the templates it is meant to read (it is not looking at nothing)', () => {
    expect(found.length).toBeGreaterThan(20);
  });

  it('names no verse by a book’s plural name: each template is named through referenceName, or allowed with its reason', () => {
    const bad = found
      .filter(({ file, line, text }) => {
        if (NAMED.test(line)) return false;
        const ident = joinedName(line);
        if (ident !== undefined && madeNamed(text, ident)) return false;
        return !ALLOWED.some((a) => a.file === file && line.includes(a.snippet));
      })
      .map(({ file, n, line }) => `${file}:${n}: ${line.trim()}`);
    expect(bad, 'join the name through referenceName (src/data/books.ts), or allow the line above with its reason').toEqual([]);
  });

  it('keeps no stale allowance: every entry of the allow-list matches a line, and says why', () => {
    for (const a of ALLOWED) {
      expect(a.why.length, a.file).toBeGreaterThan(20);
      expect(found.some(({ file, line }) => file === a.file && line.includes(a.snippet)), `${a.file}: ${a.snippet}`).toBe(true);
    }
  });
});
