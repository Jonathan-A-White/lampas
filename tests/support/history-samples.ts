// tests/support/history-samples.ts — sample journeys for Lampas History (mw-fi2wq9i.15), each made with src/history/journey.ts's own functions, so a sample can never be a journey the app could
// not have recorded. A journey is written as the moves he makes: `made(at, [go(...), back(...), ...])`.
import { back as goBack, emptyJourney, forward as goForward, jump, stay, turn, type Journey, type Means } from '../../src/history/journey';

export interface SamplePlace {
  book: string;
  chapter: number;
  verse?: number;
}

export const SEC = 1000;
export const MIN = 60 * SEC;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;

/** Monday 21 December 2026, 7:10 in the morning, UTC. */
export const MORNING = Date.UTC(2026, 11, 21, 7, 10);

const NAMES: Record<string, string> = {
  gen: 'Genesis', exo: 'Exodus', psa: 'Psalm', isa: 'Isaiah', mat: 'Matthew', mrk: 'Mark', jhn: 'John', act: 'Acts', rom: 'Romans', '1co': '1 Corinthians', eph: 'Ephesians', col: 'Colossians',
  '1th': '1 Thessalonians', heb: 'Hebrews', '1pe': '1 Peter', rev: 'Revelation',
};
/** A place as the app names it. */
export const placeName = ({ book, chapter, verse }: SamplePlace): string => `${NAMES[book] ?? book} ${chapter}${verse === undefined ? '' : `:${verse}`}`;

/** One thing he does, and how long he then stays (ms). */
export type Move =
  | { do: 'go'; id?: string; place: SamplePlace; heading?: string; means: Means; stay: number }
  | { do: 'back' | 'forward'; stay: number }
  | { do: 'turn'; chapter: SamplePlace; stay: number }
  | { do: 'away'; stay: number };

/** 'gen 1:3' as a place. */
export const place = (ref: string): SamplePlace => {
  const [, book, chapter, verse] = /^(\S+) (\d+)(?::(\d+))?$/.exec(ref)!;
  return { book, chapter: Number(chapter), ...(verse !== undefined && { verse: Number(verse) }) };
};

/** A jump to `ref`; its id is the ref itself unless one is given. */
export const go = (ref: string, stayed: number, heading?: string, more: { id?: string; means?: Means } = {}): Move => ({
  do: 'go', id: more.id ?? ref, place: place(ref), heading, means: more.means ?? 'reference', stay: stayed,
});
export const back = (stayed: number): Move => ({ do: 'back', stay: stayed });
export const forward = (stayed: number): Move => ({ do: 'forward', stay: stayed });
export const turned = (ref: string, stayed: number): Move => ({ do: 'turn', chapter: place(ref), stay: stayed });
export const away = (ms: number): Move => ({ do: 'away', stay: ms });

/** The journey of these moves, the first made at `at`. */
export function made(at: number, moves: readonly Move[], from: Journey<SamplePlace> = emptyJourney<SamplePlace>()): Journey<SamplePlace> {
  let j = from;
  let now = at;
  let n = 0;
  for (const move of moves) {
    n += 1;
    if (move.do === 'away') {
      now += move.stay;
      continue;
    }
    if (move.do === 'go') j = jump(j, { id: move.id ?? `s${n}`, place: move.place, chapter: { book: move.place.book, chapter: move.place.chapter }, heading: move.heading, means: move.means, at: now });
    else if (move.do === 'turn') j = turn(j, { id: `t${n}`, chapter: move.chapter, at: now });
    else j = move.do === 'back' ? goBack(j, now) : goForward(j, now);
    now += move.stay;
    if (move.stay > 0) j = stay(j, { id: `r${n}`, ms: move.stay, at: now });
  }
  return j;
}

/** The design's walk: Genesis 1, a reference to John 1, one to Hebrews 11, Back to John (for `johnAgain`), one to Colossians 1. */
export const theWalk = (johnAgain = 3 * SEC): Journey<SamplePlace> =>
  made(MORNING, [
    go('gen 1:1', 9 * MIN, 'The Creation'),
    go('jhn 1:1', 6 * MIN, 'The Beginning'),
    go('heb 11:3', 3 * MIN, 'Faith and Assurance'),
    back(johnAgain),
    go('col 1:16', 4 * MIN, 'The Supremacy of the Son'),
  ]);

/** A morning with two trips out from Genesis and home again, a peek on the second, pages turned in John, and Psalm 8 in the evening. */
export const aDay = (): Journey<SamplePlace> =>
  made(MORNING, [
    go('gen 1:1', 9 * MIN, 'The Creation'),
    go('jhn 1:1', 6 * MIN, 'The Beginning'),
    turned('jhn 2', 4 * MIN),
    turned('jhn 3', 5 * MIN),
    go('col 1:16', 4 * MIN, 'The Supremacy of the Son'),
    back(2 * SEC),
    back(8 * MIN),
    go('psa 33:6', 5 * MIN, 'Praise to the Creator'),
    go('1pe 3:20', 4 * SEC, 'Turning from Evil'),
    back(2 * SEC),
    go('heb 11:3', 3 * MIN, 'Faith and Assurance'),
    back(SEC),
    back(12 * MIN),
    away(8 * HOUR),
    go('psa 8:1', 7 * MIN, 'How Majestic Is Your Name!', { means: 'picker' }),
  ]);

const PLACES: ReadonlyArray<readonly [string, string]> = [
  ['gen 1:1', 'The Creation'], ['jhn 1:1', 'The Beginning'], ['col 1:16', 'The Supremacy of the Son'], ['heb 11:3', 'Faith and Assurance'], ['rom 4:17', 'Abraham Justified by Faith'],
  ['1th 5:16', 'Christian Living and a Final Blessing'], ['isa 40:26', 'Comfort, Comfort My People'], ['psa 33:6', 'Praise to the Creator'], ['1co 15:45', 'The Resurrection Body'],
  ['eph 2:10', 'Alive with Christ'], ['rev 21:1', 'A New Heaven and a New Earth'], ['exo 20:11', 'The Ten Commandments'], ['mat 6:26', 'Do Not Worry'], ['act 17:24', 'Paul before the Areopagus'],
  ['1pe 1:24', 'A Living Hope'],
];

/** How often he pressed Back before each jump of the full day: 40 jumps, no stop more than eight deep. */
const BACKS = [0, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0, 5, 1, 0, 0, 0, 2, 0, 0, 7, 0, 0, 0, 0, 1, 1, 0, 4, 1, 1, 0, 2, 0, 0, 6, 0, 0, 2, 0, 1];
const STAYS = [4 * MIN, 40 * SEC, 5 * SEC, 9 * MIN, 2 * MIN, 25 * SEC, 3 * SEC];

/** One day of 40 stops with a chain eight deep: branches, returns long and short, and peeks. */
export function aFullDay(at = MORNING): Journey<SamplePlace> {
  const moves: Move[] = [];
  BACKS.forEach((backs, i) => {
    for (let b = 0; b < backs; b++) moves.push(back(b === backs - 1 && i % 2 === 1 ? 50 * SEC : 2 * SEC));
    const [ref, heading] = PLACES[i % PLACES.length];
    moves.push(go(ref, STAYS[i % STAYS.length], heading, { id: `d${i}` }));
  });
  return made(at, moves);
}

/** `count` stops over about thirty days, the last of them today: sittings of twelve jumps, some Backs, as a reader's month is. */
export function aMonth(count: number, at = MORNING): Journey<SamplePlace> {
  const sittings = Math.ceil(count / 12);
  const apart = Math.floor((29 * DAY) / Math.max(1, sittings));
  let j = emptyJourney<SamplePlace>();
  for (let s = 0, n = 0; s < sittings; s++) {
    const moves: Move[] = [];
    for (let i = 0; i < 12 && n < count; i++, n++) {
      if (i % 4 === 3) moves.push(back(2 * SEC), back(i % 8 === 7 ? 30 * SEC : SEC));
      const [ref, heading] = PLACES[(n * 7) % PLACES.length];
      moves.push(go(ref, STAYS[n % STAYS.length], heading, { id: `m${n}` }));
    }
    j = made(at - (sittings - 1 - s) * apart, moves, j);
  }
  return j;
}
