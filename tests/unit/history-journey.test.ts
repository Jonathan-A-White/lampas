// tests/unit/history-journey.test.ts — the rules of Lampas History (mw-fi2wq9i.1): 'here', Back, Forward, branches, taps, sittings and a window of time. journey.ts is generic in its place type
// and imports nothing of the app, so these tests use a place of their own.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  AWAY_MS, back, behind, changedStops, emptyJourney, endOfBranch, firstOfSitting, forward, headed, heard, jump, land, onward, resume, stay, tap, turn, within,
  type Journey, type Stop,
} from '../../src/history/journey';

interface Place {
  book: string;
  chapter: number;
  verse?: number;
}

const MIN = 60_000;
const at = (minutes: number) => 1_000_000 + minutes * MIN;

const GEN1: Place = { book: 'gen', chapter: 1 };
const JHN1: Place = { book: 'jhn', chapter: 1 };
const HEB11: Place = { book: 'heb', chapter: 11 };
const COL1: Place = { book: 'col', chapter: 1 };
const PSA8: Place = { book: 'psa', chapter: 8 };

const empty = (): Journey<Place> => emptyJourney<Place>();
const go = (j: Journey<Place>, id: string, place: Place, minute: number) => jump(j, { id, place, means: 'reference', at: at(minute) });
const stopOf = (j: Journey<Place>, id: string): Stop<Place> => j.stops.get(id)!;
const childrenOf = (j: Journey<Place>, id: string) => [...j.stops.values()].filter((s) => s.parent === id).map((s) => s.id);

/** Genesis 1 (g), John 1 (j), Hebrews 11 (h), back, Colossians 1 (c). */
const walk = () => go(back(go(go(go(empty(), 'g', GEN1, 0), 'j', JHN1, 1), 'h', HEB11, 2), at(3)), 'c', COL1, 4);

describe('the walk of the design', () => {
  it('makes four stops, John with two branches, here on Colossians, Hebrews kept and John visited twice', () => {
    const j = walk();
    expect(j.stops.size).toBe(4);
    expect(childrenOf(j, 'j')).toEqual(['h', 'c']);
    expect(j.here).toBe('c');
    expect(stopOf(j, 'h').place).toEqual(HEB11);
    expect(stopOf(j, 'j').visits).toHaveLength(2);
    expect(stopOf(j, 'j').visits[1]).toEqual({ chapter: JHN1, start: at(3), length: 0, listened: false });
  });

  it('joins each jump to the stop he was on and keeps what the jump said', () => {
    const j = jump(go(empty(), 'g', GEN1, 0), { id: 'j', place: { ...JHN1, verse: 14 }, chapter: JHN1, heading: 'The Word Became Flesh', means: 'search', at: at(1) });
    expect(stopOf(j, 'g').parent).toBeUndefined();
    expect(stopOf(j, 'j')).toMatchObject({ parent: 'g', means: 'search', heading: 'The Word Became Flesh', place: { book: 'jhn', chapter: 1, verse: 14 } });
    expect(stopOf(j, 'j').visits).toEqual([{ chapter: JHN1, start: at(1), length: 0, listened: false }]);
  });

  it('never changes the journey it was given', () => {
    const before = go(empty(), 'g', GEN1, 0);
    const kept = structuredClone(before);
    go(before, 'j', JHN1, 1);
    stay(before, { id: 'x', ms: MIN, at: at(1) });
    expect(before).toEqual(kept);
  });
});

describe('the verse he left from, and what is heard while he is elsewhere', () => {
  const sameChapter = (a: Place, b: Place) => a.book === b.book && a.chapter === b.chapter;
  const hear = (j: Journey<Place>, chapter: Place, minute: number, minutes = 1) => heard(j, { id: `h${minute}`, chapter, ms: minutes * MIN, at: at(minute), same: sameChapter });

  it('keeps the verse he left from on the stop he jumped to', () => {
    const j = jump(go(empty(), 'j', JHN1, 0), { id: 'h', place: { ...HEB11, verse: 3 }, chapter: HEB11, means: 'reference', from: { ...JHN1, verse: 1 }, at: at(1) });
    expect(stopOf(j, 'h')).toMatchObject({ place: { book: 'heb', chapter: 11, verse: 3 }, from: { book: 'jhn', chapter: 1, verse: 1 } });
  });

  it('records a chapter heard on the stop he is on, which does not move, and he is not on that visit', () => {
    let j = go(go(empty(), 'g', GEN1, 0), 'j', JHN1, 1);
    j = hear(j, PSA8, 3, 2);
    j = hear(j, PSA8, 4);
    j = stay(j, { id: 'x', ms: MIN, at: at(5) });
    expect(j.here).toBe('j');
    expect(stopOf(j, 'j').visits).toEqual([
      { chapter: JHN1, start: at(1), length: MIN, listened: false },
      { chapter: PSA8, start: at(1), length: 3 * MIN, listened: true, away: true },
    ]);
    j = turn(j, { id: 'y', chapter: { ...JHN1, chapter: 2 }, at: at(6) });
    j = back(go(j, 'h', HEB11, 7), at(8));
    expect(stopOf(j, 'j').visits.at(-1)!.chapter).toEqual({ book: 'jhn', chapter: 2 });
  });

  it('starts a new stretch of what is heard after thirty minutes away, and with nothing kept yet is a stop of its own', () => {
    const j = hear(go(empty(), 'j', JHN1, 0), PSA8, 45);
    expect(stopOf(j, 'j').visits.at(-1)).toEqual({ chapter: PSA8, start: at(44), length: MIN, listened: true, away: true });
    expect(j.first).toBe('j');
    const first = hear(empty(), PSA8, 1);
    expect(stopOf(first, first.here!)).toMatchObject({ place: PSA8, means: 'other', visits: [{ length: MIN, listened: true }] });
  });
});

describe('Back and Forward', () => {
  it('grows a branch from the right stop after two Backs', () => {
    const three = go(go(go(empty(), 'g', GEN1, 0), 'j', JHN1, 1), 'h', HEB11, 2);
    const j = go(back(back(three, at(3)), at(4)), 'p', PSA8, 5);
    expect(stopOf(j, 'p').parent).toBe('g');
    expect(childrenOf(j, 'g')).toEqual(['j', 'p']);
    expect(j.stops.size).toBe(4);
  });

  it('goes forward to the child he left last, and adds no stop', () => {
    const atJohn = back(walk(), at(5));
    expect(atJohn.here).toBe('j');
    expect(onward(atJohn)?.id).toBe('c');
    const j = forward(atJohn, at(6));
    expect(j.here).toBe('c');
    expect(j.stops.size).toBe(4);
    expect(stopOf(j, 'c').visits).toHaveLength(2);
  });

  it('goes forward to the branch he was last on, not the one made last', () => {
    // On Hebrews by a tap from John, then back: Forward returns to Hebrews, though Colossians is the newer child.
    const atJohn = back(walk(), at(5));
    const onHebrews = tap(atJohn, 'h', { id: 'x', means: 'other', at: at(6) });
    expect(onHebrews.here).toBe('h');
    expect(forward(back(onHebrews, at(7)), at(8)).here).toBe('h');
  });

  it('goes back to the chapter he left the parent from, after page turns', () => {
    let j = go(empty(), 'j', JHN1, 0);
    j = turn(j, { id: 'x', chapter: { book: 'jhn', chapter: 2 }, at: at(1) });
    j = back(go(j, 'h', HEB11, 2), at(3));
    expect(stopOf(j, 'j').visits.at(-1)?.chapter).toEqual({ book: 'jhn', chapter: 2 });
  });

  it('does nothing with nowhere to go', () => {
    const one = go(empty(), 'g', GEN1, 0);
    expect(back(one, at(1))).toEqual(one);
    expect(forward(one, at(1))).toEqual(one);
    expect(behind(one)).toBeUndefined();
    expect(onward(one)).toBeUndefined();
    expect(back(empty(), at(1))).toEqual(empty());
  });
});

describe('page turns and staying', () => {
  it('is one stop with a visit for each chapter from John 1 to John 4', () => {
    let j = go(empty(), 'j', JHN1, 0);
    for (let chapter = 2; chapter <= 4; chapter++) j = turn(j, { id: `x${chapter}`, chapter: { book: 'jhn', chapter }, at: at(chapter) });
    expect(j.stops.size).toBe(1);
    expect(stopOf(j, 'j').place).toEqual(JHN1);
    expect(stopOf(j, 'j').visits.map((v) => v.chapter.chapter)).toEqual([1, 2, 3, 4]);
    expect(j.here).toBe('j');
  });

  it('adds the time to the visit he is on, and remembers it was listened to', () => {
    let j = go(empty(), 'j', JHN1, 0);
    j = stay(j, { id: 'x', ms: 2 * MIN, at: at(2) });
    j = stay(j, { id: 'x', ms: 3 * MIN, at: at(5), listened: true });
    j = stay(j, { id: 'x', ms: MIN, at: at(6) });
    expect(stopOf(j, 'j').visits).toEqual([{ chapter: JHN1, start: at(0), length: 6 * MIN, listened: true }]);
  });

  it('marks a chapter read on by the voice as listened', () => {
    const j = turn(go(empty(), 'j', JHN1, 0), { id: 'x', chapter: { book: 'jhn', chapter: 2 }, at: at(4), listened: true });
    expect(stopOf(j, 'j').visits.map((v) => v.listened)).toEqual([false, true]);
  });

  it('gives a stop its heading once the chapter has loaded', () => {
    const j = headed(go(empty(), 'j', JHN1, 0), 'j', 'The Beginning');
    expect(stopOf(j, 'j').heading).toBe('The Beginning');
    expect(headed(j, 'nothing', 'x')).toEqual(j);
  });
});

describe('a tap on a stop', () => {
  it('moves here to a parent or a child on the line, adding no stop', () => {
    const onGenesis = tap(walk(), 'g', { id: 'x', means: 'other', at: at(5) });
    expect(onGenesis.here).toBe('g');
    expect(onGenesis.stops.size).toBe(4);
    expect(stopOf(onGenesis, 'g').visits).toHaveLength(2);
    // and Forward walks down the way he came
    expect(forward(onGenesis, at(6)).here).toBe('j');
    expect(forward(forward(onGenesis, at(6)), at(7)).here).toBe('c');

    const onColossians = tap(onGenesis, 'c', { id: 'y', means: 'other', at: at(8) });
    expect(onColossians.here).toBe('c');
    expect(onColossians.stops.size).toBe(4);
  });

  it('makes a new stop joined to here for a stop off the current line', () => {
    const j = tap(headed(walk(), 'h', 'By Faith'), 'h', { id: 'n', means: 'other', at: at(5) });
    expect(j.here).toBe('n');
    expect(j.stops.size).toBe(5);
    expect(stopOf(j, 'n')).toMatchObject({ parent: 'c', place: HEB11, heading: 'By Faith', means: 'other' });
    expect(stopOf(j, 'n').visits).toEqual([{ chapter: HEB11, start: at(5), length: 0, listened: false }]);
    expect(stopOf(j, 'h').visits).toHaveLength(1);
  });

  it('does nothing on the stop he is on, or one that is not there', () => {
    const j = walk();
    expect(tap(j, 'c', { id: 'x', means: 'other', at: at(5) })).toEqual(j);
    expect(tap(j, 'nothing', { id: 'x', means: 'other', at: at(5) })).toEqual(j);
  });

  it('lands on any stop by its id, as the phone’s own Back does', () => {
    const j = land(walk(), 'h', at(5));
    expect(j.here).toBe('h');
    expect(j.stops.size).toBe(4);
    expect(stopOf(j, 'h').visits).toHaveLength(2);
  });
});

describe('a sitting', () => {
  const later = (minutes: number) => at(minutes) + AWAY_MS;

  it('is thirty minutes', () => expect(AWAY_MS).toBe(30 * MIN));

  it('goes on under thirty minutes away', () => {
    const j = go(go(empty(), 'g', GEN1, 0), 'j', JHN1, 29);
    expect(stopOf(j, 'j').parent).toBe('g');
    expect(firstOfSitting(j)?.id).toBe('g');
  });

  it('ends the sitting, never the trail: a jump after the break is joined to the stop he was on and is the new sitting’s first stop', () => {
    const j = go(walk(), 'p', PSA8, 34);
    expect(stopOf(j, 'p').parent).toBe('c');
    expect(stopOf(j, 'c').ahead).toBe('p');
    expect(firstOfSitting(j)?.id).toBe('p');
    expect(behind(j)?.id).toBe('c');
  });

  it('keeps Back and Forward after the break, and the first stop reached is the new sitting’s first', () => {
    const j = back(walk(), later(4));
    expect(j.here).toBe('j');
    expect(j.stops.get('j')!.visits).toHaveLength(3);
    expect(firstOfSitting(j)?.id).toBe('j');
    expect(forward(j, later(5)).here).toBe('c');
  });

  it('makes a page turned after thirty minutes away a new visit of the stop he is on', () => {
    const turned = turn(go(empty(), 'j', JHN1, 0), { id: 'n', chapter: { book: 'jhn', chapter: 2 }, at: later(0) });
    expect(turned.here).toBe('j');
    expect(turned.stops.size).toBe(1);
    expect(stopOf(turned, 'j').visits.map((v) => v.chapter.chapter)).toEqual([1, 2]);
    expect(firstOfSitting(turned)?.id).toBe('j');
  });

  it('makes a page read after thirty minutes away a new visit, never a longer old one', () => {
    // the minute counted began thirty minutes after he was last there
    const read = stay(go(empty(), 'j', JHN1, 0), { id: 'n', ms: MIN, at: later(1) });
    expect(read.here).toBe('j');
    expect(read.stops.size).toBe(1);
    expect(stopOf(read, 'j').visits).toEqual([
      { chapter: JHN1, start: at(0), length: 0, listened: false },
      { chapter: JHN1, start: later(0), length: MIN, listened: false },
    ]);
  });

  it('lands on a stop with the chapter he is shown, when it is not the one he left it in', () => {
    const j = land(walk(), 'h', at(5), { book: 'heb', chapter: 12 });
    expect(stopOf(j, 'h').visits.at(-1)?.chapter).toEqual({ book: 'heb', chapter: 12 });
  });

  it('counts one long stay as being there, not as being away', () => {
    const j = stay(go(empty(), 'j', JHN1, 0), { id: 'n', ms: 45 * MIN, at: at(45) });
    expect(j.stops.size).toBe(1);
    expect(stopOf(j, 'j').visits[0].length).toBe(45 * MIN);
    expect(stopOf(go(j, 'h', HEB11, 46), 'h').parent).toBe('j');
  });

  it('holds back to its first stop and forward to the end of the branch', () => {
    const j = walk();
    expect(firstOfSitting(j)?.id).toBe('g');
    const start = land(j, firstOfSitting(j)!.id, at(5));
    expect(start.here).toBe('g');
    expect(endOfBranch(start)?.id).toBe('c');
    expect(endOfBranch(j)?.id).toBe('c');
    expect(endOfBranch(empty())).toBeUndefined();
  });
});

describe('reopening', () => {
  const kept = () => [...stay(walk(), { id: 'x', ms: 6 * MIN, at: at(10) }).stops.values()];

  it('puts here on the last stop when it is under thirty minutes old, with its sitting', () => {
    const j = resume(kept(), at(10) + AWAY_MS - 1);
    expect(j.here).toBe('c');
    expect(firstOfSitting(j)?.id).toBe('g');
    expect(j.stops.size).toBe(4);
    expect(stopOf(go(j, 'p', PSA8, 39), 'p').parent).toBe('c');
  });

  it('keeps here thirty minutes later, with no sitting until he does something there', () => {
    const j = resume(kept(), at(10) + AWAY_MS);
    expect(j.here).toBe('c');
    expect(firstOfSitting(j)).toBeUndefined();
    expect(j.stops.size).toBe(4);
    const jumped = go(j, 'p', PSA8, 41);
    expect(stopOf(jumped, 'p').parent).toBe('c');
    expect(firstOfSitting(jumped)?.id).toBe('p');
  });

  it('takes the first stop of the last sitting only', () => {
    const two = go(go(walk(), 'p', PSA8, 100), 'q', HEB11, 101);
    const j = resume([...two.stops.values()], at(102));
    expect(j.here).toBe('q');
    expect(firstOfSitting(j)?.id).toBe('p');
  });

  it('is an empty journey with nothing kept', () => {
    expect(resume<Place>([], at(0))).toEqual(empty());
  });
});

describe('John 1, Hebrews 11, forty minutes away, then more reading in Hebrews', () => {
  const read = () => go(go(empty(), 'j', JHN1, 0), 'h', HEB11, 1);
  const readOn = (j: Journey<Place>, minute: number) => stay(j, { id: 'x', ms: MIN, at: at(minute) });

  const check = (j: Journey<Place>) => {
    expect(j.stops.size).toBe(2);
    expect(stopOf(j, 'h').visits).toHaveLength(2);
    expect(stopOf(j, 'h').visits[0].length).toBe(0);
    expect(stopOf(j, 'h').visits[1].length).toBe(MIN);
    expect(firstOfSitting(j)?.id).toBe('h');
    expect(behind(j)?.id).toBe('j');
    expect(back(j, j.seen!).here).toBe('j');
  };

  it('is still two stops, Hebrews visited twice, first of the sitting, and Back goes to John', () => check(readOn(read(), 42)));

  it('is the same after a cold open the next day', () => check(readOn(resume([...read().stops.values()], at(24 * 60)), 24 * 60 + 1)));

  it('has Hebrews as the parent of a jump after the break', () => {
    const j = go(read(), 'p', PSA8, 41);
    expect(stopOf(j, 'p').parent).toBe('h');
    const opened = go(resume([...read().stops.values()], at(24 * 60)), 'p', PSA8, 24 * 60 + 1);
    expect(stopOf(opened, 'p').parent).toBe('h');
  });

  it('never has behind() and back(), or onward() and forward(), disagree', () => {
    const backed = back(walk(), at(5));
    const journeys = [empty(), read(), walk(), backed, readOn(read(), 42), resume([...walk().stops.values()], at(24 * 60)), resume([...backed.stops.values()], at(24 * 60))];
    for (const j of journeys) {
      for (const time of [at(6), at(100), at(48 * 60)]) {
        expect(back(j, time).here).toBe(behind(j)?.id ?? j.here);
        expect(forward(j, time).here).toBe(onward(j)?.id ?? j.here);
      }
    }
  });
});

describe('a window of time', () => {
  it('returns every stop with a visit inside the window, earliest first', () => {
    let j = go(empty(), 'g', GEN1, 0);
    j = stay(j, { id: 'x', ms: 8 * MIN, at: at(8) });
    j = go(go(j, 'j', JHN1, 9), 'h', HEB11, 20);
    j = back(j, at(30));
    const ids = (from: number, to: number) => within(j.stops.values(), from, to).map((s) => s.id);
    expect(ids(at(0), at(100))).toEqual(['g', 'j', 'h']);
    // Genesis was still being read when the window opened; Hebrews begins as it closes
    expect(ids(at(5), at(20))).toEqual(['g', 'j']);
    // John's second visit is what puts it inside
    expect(ids(at(30), at(31))).toEqual(['j']);
    expect(ids(at(8), at(9))).toEqual([]);
  });
});

describe('the stops a move changed', () => {
  it('lists only the new and the changed ones, for the store', () => {
    const before = walk();
    const after = go(before, 'p', PSA8, 5);
    expect(changedStops(before, after).map((s) => s.id).sort()).toEqual(['c', 'p']);
    expect(changedStops(before, before)).toEqual([]);
  });
});

describe('journey.ts', () => {
  it('imports nothing', () => {
    expect(readFileSync('src/history/journey.ts', 'utf8')).not.toMatch(/^\s*import\b|\bimport\(|\bfrom\s+['"]/m);
  });
});
