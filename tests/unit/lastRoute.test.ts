import { beforeEach, describe, expect, it } from 'vitest';
import {
  KEPT_ADDRESSES,
  forgetTrail,
  isKeptHash,
  previousAddress,
  readLastRoute,
  readScrolls,
  restoreLastRoute,
  saveLastRoute,
  saveScrolls,
} from '../../src/nav/lastRoute';
import { navigate } from '../support/routes';

const visit = (hash: string) => {
  window.history.pushState(null, '', `/${hash}`);
  saveLastRoute(hash);
};
const savedTrail = (): string[] => JSON.parse(localStorage.getItem('lampas.trail') ?? '[]');

beforeEach(() => {
  localStorage.clear();
  forgetTrail();
  window.history.replaceState(null, '', '/');
});

describe('the trail of places he visited', () => {
  it('keeps the last 20 and no more', () => {
    for (let n = 1; n <= 30; n += 1) visit(`#/?c=8&v=${n}`);
    const trail = savedTrail();
    expect(trail).toHaveLength(KEPT_ADDRESSES);
    expect(trail[0]).toBe('#/?c=8&v=11');
    expect(trail[19]).toBe('#/?c=8&v=30');
  });

  it('drops repeats in a row', () => {
    visit('#/words');
    visit('#/words');
    visit('#/test');
    visit('#/words');
    expect(savedTrail()).toEqual(['#/words', '#/test', '#/words']);
  });

  it('never keeps the Unlock screen or the licence screen', () => {
    visit('#/words');
    visit('#/unlock');
    visit('#/licence');
    expect(savedTrail()).toEqual(['#/words']);
    expect(isKeptHash('#/settings')).toBe(true);
    expect(isKeptHash('#/review')).toBe(true);
    expect(isKeptHash('#/today')).toBe(true);
    expect(isKeptHash('#/placement')).toBe(true);
    expect(isKeptHash('#/goal')).toBe(true);
    // the Share screen and the talk a share was placed in (mw-y3qno5.2): a reopen finds him in it
    expect(isKeptHash('#/share?s=1-abc')).toBe(true);
    expect(isKeptHash('#/share?talk=rom.8.28')).toBe(true);
    expect(isKeptHash('#/paradigms')).toBe(true);
    expect(isKeptHash('#/studyway')).toBe(true);
    expect(isKeptHash('#/memory')).toBe(true);
    expect(isKeptHash('#/requests')).toBe(true);
    expect(isKeptHash('#/askmore')).toBe(true);
    expect(isKeptHash('#/help')).toBe(true);
    expect(isKeptHash('#/help?page=licence')).toBe(true);
    expect(isKeptHash('#/library?kind=lexicon')).toBe(true);
    expect(isKeptHash('#/conversations')).toBe(true);
    expect(isKeptHash('#/history?day=2026-12-21')).toBe(true);
    expect(isKeptHash('#/lists')).toBe(true);
    expect(isKeptHash('#/lists/7')).toBe(true);
    expect(isKeptHash('#/lists/')).toBe(false);
    expect(isKeptHash('#/lists/x')).toBe(false);
    expect(isKeptHash('#/preface')).toBe(true);
    // the lessons on variant readings (mw-9ji6ek0.18): the list and each page
    expect(isKeptHash('#/lessons/variants')).toBe(true);
    expect(isKeptHash('#/lessons/variants/3')).toBe(true);
    expect(isKeptHash('#/lessons/variants/')).toBe(false);
    expect(isKeptHash('#/lessons/variants/x')).toBe(false);
    expect(isKeptHash('#/lessons')).toBe(false);
    expect(isKeptHash('#/preface/robinson')).toBe(true);
    expect(isKeptHash('#/paradigms?t=eimi&mode=review')).toBe(true);
    expect(isKeptHash('#/unlock')).toBe(false);
    expect(isKeptHash('#/licence')).toBe(false);
    expect(readLastRoute()).toBe('#/words');
  });

  it('keeps the last place as the one a bare open returns to', () => {
    visit('#/words');
    visit('#/test');
    expect(readLastRoute()).toBe('#/test');
  });
});

describe('opening the app', () => {
  it('a bare open returns to the chapter he left, whatever book it is in', () => {
    localStorage.setItem('lampas.trail', JSON.stringify(['#/?b=1jn&c=1&view=english&weave=off&v=3']));
    restoreLastRoute();
    expect(window.location.hash).toBe('#/?b=1jn&c=1&view=english&weave=off&v=3');
    expect(isKeptHash(window.location.hash)).toBe(true);
  });

  it('a bare open lands on the newest place and rebuilds history so Back walks the trail', () => {
    localStorage.setItem('lampas.trail', JSON.stringify(['#/?c=8&view=greek&v=28', '#/words', '#/test']));
    restoreLastRoute();
    expect(window.location.hash).toBe('#/test');
    window.history.back();
    return new Promise<void>((resolve) =>
      window.addEventListener(
        'popstate',
        () => {
          expect(window.location.hash).toBe('#/words');
          resolve();
        },
        { once: true },
      ),
    );
  });

  it('past the oldest place Back lands on Home', async () => {
    localStorage.setItem('lampas.trail', JSON.stringify(['#/words', '#/test']));
    restoreLastRoute();
    const back = () =>
      new Promise<string>((resolve) => {
        window.addEventListener('popstate', () => resolve(window.location.hash), { once: true });
        window.history.back();
      });
    expect(await back()).toBe('#/words');
    expect(await back()).toBe('#/');
  });

  it('an address in the URL at open wins over the saved one', () => {
    localStorage.setItem('lampas.trail', JSON.stringify(['#/words', '#/test']));
    window.history.replaceState(null, '', '/#/about');
    restoreLastRoute();
    expect(window.location.hash).toBe('#/about');
  });

  // mw-fnvjof.17.499: the reader writes view and weave into its own address, so the trail kept '#/?b=isa&c=8&view=english&weave=off' and a link or a reload before that write
  // names '#/?b=isa&c=8': the same screen. It is not a second place to come back to: Back from it must leave the chapter, not land on the same one.
  const back = () =>
    new Promise<string>((resolve) => {
      window.addEventListener('popstate', () => resolve(window.location.hash), { once: true });
      window.history.back();
    });
  // leave the history where it was, as a later test counts its entries
  const forward = () =>
    new Promise<void>((resolve) => {
      window.addEventListener('popstate', () => resolve(), { once: true });
      window.history.forward();
    });
  const KEPT_ROM = '#/?b=rom&c=8&view=english&weave=off';
  const KEPT_ISA = '#/?b=isa&c=8&view=english&weave=off';

  it('an address naming the chapter the trail ended in, but not its view and weave, makes no second entry: Back leaves the chapter', async () => {
    localStorage.setItem('lampas.trail', JSON.stringify([KEPT_ROM, KEPT_ISA]));
    window.history.replaceState(null, '', '/#/?b=isa&c=8');
    restoreLastRoute();
    expect(window.location.hash).toBe('#/?b=isa&c=8');
    expect(await back()).toBe(KEPT_ROM);
    await forward();
  });

  it('a reload on that address, whose entry has its place in the trail, keeps the trail as long as the history', async () => {
    localStorage.setItem('lampas.trail', JSON.stringify([KEPT_ROM, KEPT_ISA]));
    window.history.replaceState({ i: 0 }, '', `/${KEPT_ROM}`);
    window.history.pushState({ i: 1 }, '', '/#/?b=isa&c=8');
    restoreLastRoute();
    expect(previousAddress()).toBe(KEPT_ROM);
    expect(await back()).toBe(KEPT_ROM);
    await forward();
  });

  it('with nothing saved a bare open stays bare', () => {
    restoreLastRoute();
    expect(window.location.hash).toBe('');
  });

  it('ignores a damaged trail', () => {
    localStorage.setItem('lampas.trail', '{nope');
    restoreLastRoute();
    expect(window.location.hash).toBe('');
  });
});

describe('scroll per address', () => {
  it('keeps offsets of the address and gives them back', () => {
    saveScrolls(new Map([['#/words#words', 420]]), '#/words');
    expect(readScrolls('#/words')).toEqual([['#/words#words', 420]]);
  });

  it('does not keep the offsets of a place not kept', () => {
    saveScrolls(new Map([['#/unlock#x', 5]]), '#/unlock');
    expect(readScrolls('#/unlock')).toEqual([]);
  });

  it('keeps the offsets of the last 20 addresses only', () => {
    for (let n = 0; n < 25; n += 1) saveScrolls(new Map([[`#/?v=${n}#reader`, n + 1]]), `#/?v=${n}`);
    expect(readScrolls('#/?v=0')).toEqual([]);
    expect(readScrolls('#/?v=24')).toEqual([['#/?v=24#reader', 25]]);
  });
});

describe('navigate keeps working with the trail', () => {
  it('a move between screens pushes an entry', () => {
    const before = window.history.length;
    navigate('words');
    expect(window.location.hash).toBe('#/words');
    expect(window.history.length).toBe(before + 1);
  });
});
