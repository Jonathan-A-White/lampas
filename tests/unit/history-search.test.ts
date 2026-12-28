// tests/unit/history-search.test.ts — History's search (mw-fi2wq9i.8, src/history/search.ts): word by word with slips forgiven, the books by their names and short forms, and the plain words for
// time, each a window in his zone. search.ts imports nothing: the calendar, the book names and the short forms are handed to it, here as the List hands them (src/history/PlacesList.tsx).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bookOf } from '../../src/data/books';
import { indexStops, readQuery, searchStops, type Calendar, type Searched } from '../../src/history/search';
import { calendarOf } from '../../src/history/window';
import { parseTypedReference } from '../../src/nav/links';

const ZONE = 'America/Denver';
/** Thursday 24 December 2026, ten in the morning in Denver. */
const NOW = Date.parse('2026-12-24T17:00:00Z');
const MIN = 60_000;

const calendar: Calendar = calendarOf(NOW, ZONE);
const bookName = (code: string): string => bookOf(code)?.name ?? code;
const bookNamed = (phrase: string): string | undefined => parseTypedReference(phrase)?.book;

type Stop = Searched & { id: string };

/** A stop of one visit for each chapter given ('heb 11'), the first at `at` (an ISO instant), a minute apart. */
const stop = (id: string, at: string, chapters: string, heading?: string): Stop => ({
  id,
  ...(heading !== undefined && { heading }),
  visits: chapters.split(', ').map((chapter, i) => {
    const [book, n] = chapter.split(' ');
    return { chapter: { book, chapter: Number(n) }, start: Date.parse(at) + i * MIN, length: MIN };
  }),
});

const STOPS: Stop[] = [
  stop('faith', '2026-12-23T15:00:00Z', 'heb 11', 'Faith and Assurance'),
  stop('beginning', '2026-12-22T15:00:00Z', 'jhn 1', 'The Beginning'),
  stop('love', '2026-12-16T15:00:00Z', '1co 13', 'The Way of Love'),
  stop('second', '2026-12-12T15:00:00Z', '2co 13', 'Final Warnings'),
  stop('creation', '2026-11-20T15:00:00Z', 'gen 1', 'The Creation'),
  stop('shepherd', '2025-11-02T15:00:00Z', 'psa 23', 'The LORD Is My Shepherd'),
  stop('jonah', '2026-12-23T16:00:00Z', 'jon 2', 'Jonah’s Prayer'),
  stop('nic', '2026-12-23T17:00:00Z', 'jhn 3', 'Jesus and Nicodemus'),
];

const index = indexStops(STOPS, bookName);
const ids = (query: string): string[] => searchStops(index, query, calendar, bookNamed).map((f) => f.stop.id);

describe('the headings of the chapters he turned to (mw-fi2wq9i.103)', () => {
  const turned: Stop = {
    id: 'magi', heading: 'The Pilgrimage of the Magi',
    visits: [
      { chapter: { book: 'mat', chapter: 2 }, start: Date.parse('2026-12-23T15:00:00Z'), length: MIN },
      { chapter: { book: 'mat', chapter: 5 }, start: Date.parse('2026-12-23T16:00:00Z'), length: MIN, heading: 'The Sermon on the Mount' },
    ],
  };
  const turnedIndex = indexStops([turned], bookName);

  it('find the stop by a word of any of them', () => {
    expect(searchStops(turnedIndex, 'sermon mount', calendar, bookNamed).map((f) => f.stop.id)).toEqual(['magi']);
    expect(searchStops(turnedIndex, 'magi', calendar, bookNamed).map((f) => f.stop.id)).toEqual(['magi']);
  });
});

describe('a slip is forgiven, word by word', () => {
  it("'faith asurance' finds Faith and Assurance", () => {
    expect(ids('faith asurance')).toEqual(['faith']);
    expect(ids('asurance faith')).toEqual(['faith']);
    expect(ids('Faith and Assurance')).toEqual(['faith']);
  });

  it('forgives one slip in a word of 4 or 5 letters, and no second', () => {
    expect(ids('lvoe')).toEqual(['love']); // two letters swapped
    expect(ids('lofe')).toEqual(['love']); // one wrong
    expect(ids('fath')).toEqual(['faith']); // one missing
    expect(ids('faiith')).toEqual(['faith']); // one extra
    expect(ids('foth')).toEqual([]); // two, in four letters
    expect(ids('fzzth')).toEqual([]); // two, in five
  });

  it('forgives two slips from 6 letters, and no third', () => {
    expect(ids('asuranse')).toEqual(['faith']);
    expect(ids('shephrd')).toEqual(['shepherd']);
    expect(ids('shfphrd')).toEqual(['shepherd']);
    expect(ids('shfqhrd')).toEqual([]);
  });

  it('forgives none in a word of fewer than 4 letters, but finds it as the start of a longer one', () => {
    expect(ids('wsy')).toEqual([]);
    expect(ids('beg')).toEqual(['beginning']);
  });

  it('takes a word he spelled as it is kept for that word alone', () => {
    const near = indexStops([stop('a', '2026-12-23T15:00:00Z', 'rom 8', 'Life in the Spirit'), stop('b', '2026-12-23T16:00:00Z', 'eph 5', 'Live as Children of Light')], bookName);
    expect(searchStops(near, 'life', calendar).map((f) => f.stop.id)).toEqual(['a']);
  });

  it('needs every word', () => {
    expect(ids('faith love')).toEqual([]);
  });

  it('lists all, newest first, for an empty search', () => {
    expect(ids('')).toEqual(['nic', 'jonah', 'faith', 'beginning', 'love', 'second', 'creation', 'shepherd']);
    expect(ids('  ')).toHaveLength(STOPS.length);
  });
});

describe('the books, by name and by short form', () => {
  it('Jon, Jn and John find John', () => {
    for (const query of ['Jon', 'Jn', 'John']) expect(ids(query), query).toEqual(expect.arrayContaining(['nic', 'beginning']));
    expect(ids('John')).toEqual(['nic', 'beginning']);
    expect(ids('Jn')).toEqual(['nic', 'beginning']);
    expect(ids('jn 3')).toEqual(['nic']);
    expect(ids('jn3')).toEqual(['nic']);
  });

  it("'1 cor 13' finds 1 Corinthians 13, not 2 Corinthians 13", () => {
    for (const query of ['1 cor 13', '1cor 13', '1 Corinthians 13', '1 corinthans 13']) expect(ids(query), query).toEqual(['love']);
    expect(ids('2 cor 13')).toEqual(['second']);
    expect(ids('cor 13')).toEqual(['love', 'second']);
  });

  it('holds the chapter to the book', () => {
    expect(ids('hebrews 11')).toEqual(['faith']);
    expect(ids('hebrews 11:3')).toEqual(['faith']);
    expect(ids('hebrews 1')).toEqual([]);
    expect(ids('psalm 23')).toEqual(['shepherd']);
    expect(ids('ps 23')).toEqual(['shepherd']);
  });

  it('finds a chapter a page was turned to within a stop', () => {
    const turned = indexStops([stop('t', '2026-12-23T15:00:00Z', 'jhn 1, jhn 2, jhn 3', 'The Beginning')], bookName);
    expect(searchStops(turned, 'john 3', calendar, bookNamed)).toHaveLength(1);
  });
});

/** The windows a query names, as instants. */
const windows = (query: string): string[][] =>
  readQuery(query, calendar).flatMap((term) => (term.kind === 'time' ? [[new Date(term.from).toISOString(), new Date(term.to).toISOString()]] : []));
const days = (from: string, to: string) => [[`${from}:00:00.000Z`, `${to}:00:00.000Z`]];

describe('the words for time, in his zone', () => {
  it.each([
    ['today', days('2026-12-24T07', '2026-12-25T07')],
    ['yesterday', days('2026-12-23T07', '2026-12-24T07')],
    ['last week', days('2026-12-13T07', '2026-12-20T07')],
    ['tuesday', days('2026-12-22T07', '2026-12-23T07')],
    ['thursday', days('2026-12-24T07', '2026-12-25T07')],
    ['last thursday', days('2026-12-17T07', '2026-12-18T07')],
    ['friday', days('2026-12-18T07', '2026-12-19T07')],
    ['november', days('2026-11-01T06', '2026-12-01T07')],
    ['december', days('2026-12-01T07', '2027-01-01T07')],
    ['november 2025', days('2025-11-01T06', '2025-12-01T07')],
    ['12 december', days('2026-12-12T07', '2026-12-13T07')],
    ['december 12', days('2026-12-12T07', '2026-12-13T07')],
    ['12th of December', days('2026-12-12T07', '2026-12-13T07')],
    ['12 dec', days('2026-12-12T07', '2026-12-13T07')],
    ['25 december', days('2025-12-25T07', '2025-12-26T07')],
    ['12 december 2025', days('2025-12-12T07', '2025-12-13T07')],
  ])('%s', (query, want) => {
    expect(windows(query)).toEqual(want);
  });

  it('finds what he was on in each', () => {
    expect(ids('yesterday')).toEqual(['nic', 'jonah', 'faith']);
    expect(ids('last week')).toEqual(['love']);
    expect(ids('tuesday')).toEqual(['beginning']);
    expect(ids('november')).toEqual(['creation']);
    expect(ids('12 december')).toEqual(['second']);
    expect(ids('today')).toEqual([]);
  });

  it("'john yesterday' gives both together", () => {
    expect(ids('john yesterday')).toEqual(['nic']);
    expect(ids('yesterday john')).toEqual(['nic']);
    expect(ids('faith yesterday')).toEqual(['faith']);
  });

  it('forgives a slip in a long word for time', () => {
    expect(ids('yesterdy')).toEqual(['nic', 'jonah', 'faith']);
    expect(ids('tuseday')).toEqual(['beginning']);
    expect(ids('12 decemer')).toEqual(['second']);
  });

  it('keeps May and March for headings too', () => {
    const may = indexStops([stop('m', '2026-12-23T15:00:00Z', 'jhn 17', 'That They May Be One')], bookName);
    expect(searchStops(may, 'may', calendar)).toHaveLength(1);
  });

  it('counts only the visits inside the time, for when and how long, and for the book', () => {
    const two: Stop = {
      id: 'two',
      visits: [
        { chapter: { book: 'gen', chapter: 1 }, start: Date.parse('2026-12-23T15:00:00Z'), length: 4 * MIN },
        { chapter: { book: 'rom', chapter: 8 }, start: Date.parse('2026-12-24T15:00:00Z'), length: 9 * MIN },
      ],
    };
    const kept = indexStops([two], bookName);
    expect(searchStops(kept, '', calendar)[0]).toMatchObject({ length: 13 * MIN, last: Date.parse('2026-12-24T15:00:00Z') });
    expect(searchStops(kept, 'yesterday', calendar)[0]).toMatchObject({ length: 4 * MIN, last: Date.parse('2026-12-23T15:00:00Z') });
    expect(searchStops(kept, 'romans yesterday', calendar)).toEqual([]);
  });
});

describe('the size of it', () => {
  it('answers a keystroke over 5,000 stops in under 100 ms', () => {
    const books = ['gen', 'psa', 'isa', 'mat', 'jhn', 'rom', '1co', '2co', 'heb', 'rev'];
    const word = (n: number) => [...String(n)].map((d) => 'bcdfglmnrs'[Number(d)] + 'a').join('');
    const many = Array.from({ length: 5000 }, (_, i) =>
      stop(`s${i}`, new Date(NOW - i * 20 * MIN).toISOString(), `${books[i % books.length]} ${(i % 20) + 1}`, i % 50 === 0 ? 'Faith and Assurance' : `The ${word(i)} of the ${word(i * 7)}`),
    );
    const big = indexStops(many, bookName);
    const slowest: Record<string, number> = {};
    for (const query of ['', 'f', 'fai', 'faith', 'faith asu', 'faith asurance', 'yesterday', 'john yesterday', '1 cor 13', 'shephrd']) {
      // the best of three: the host has other work
      const taken = [0, 1, 2].map(() => {
        const began = performance.now();
        searchStops(big, query, calendar, bookNamed);
        return performance.now() - began;
      });
      slowest[query] = Math.min(...taken);
    }
    expect(Object.entries(slowest).filter(([, ms]) => ms >= 100)).toEqual([]);
    expect(searchStops(big, 'faith asurance', calendar, bookNamed)).toHaveLength(100);
  });
});

it('imports nothing', () => {
  expect(readFileSync('src/history/search.ts', 'utf8')).not.toMatch(/^\s*import\b|\bfrom ['"]/m);
});
