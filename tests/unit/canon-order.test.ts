// The Old Testament's two orders (mw-fnvjof.17.373): Christian is CANON's, Jewish is the Tanakh's (Torah, Nevi'im, Ketuvim) over the same 39 books.
import { beforeEach, describe, expect, it } from 'vitest';
import { OT_BOOKS } from '../../src/data/books';
import { getOtOrder, otBooksInOrder, setOtOrder, TANAKH_PARTS } from '../../src/data/canonOrder';

const JEWISH = [
  'gen', 'exo', 'lev', 'num', 'deu',
  'jos', 'jdg', '1sa', '2sa', '1ki', '2ki', 'isa', 'jer', 'ezk', 'hos', 'jol', 'amo', 'oba', 'jon', 'mic', 'nam', 'hab', 'zep', 'hag', 'zec', 'mal',
  'psa', 'pro', 'job', 'sng', 'rut', 'lam', 'ecc', 'est', 'dan', 'ezr', 'neh', '1ch', '2ch',
];

beforeEach(() => localStorage.clear());

describe('otBooksInOrder', () => {
  it('Christian order is the Old Testament as CANON has it', () => {
    expect(otBooksInOrder('christian').map((b) => b.code)).toEqual(OT_BOOKS.map((b) => b.code));
  });

  it('Jewish order is the 39 codes of the Tanakh, each once, the same set as Christian', () => {
    const jewish = otBooksInOrder('jewish').map((b) => b.code);
    expect(jewish).toEqual(JEWISH);
    expect(new Set(jewish).size).toBe(39);
    expect([...jewish].sort()).toEqual(OT_BOOKS.map((b) => b.code).sort());
  });

  it('the three parts are Torah, Nevi\'im and Ketuvim, with letters Ta, Na, Kh, and hold the Jewish order end to end', () => {
    expect(TANAKH_PARTS.map((p) => p.letter).join('')).toBe('TaNaKh');
    expect(TANAKH_PARTS.map((p) => p.heading)).toEqual(['Torah (Law)', "Nevi'im (Prophets)", 'Ketuvim (Writings)']);
    expect(TANAKH_PARTS.flatMap((p) => p.codes)).toEqual(JEWISH);
  });
});

describe('the order kept on this phone', () => {
  it('is Christian until he chooses, and keeps what he chose', () => {
    expect(getOtOrder()).toBe('christian');
    setOtOrder('jewish');
    expect(getOtOrder()).toBe('jewish');
    setOtOrder('christian');
    expect(getOtOrder()).toBe('christian');
  });

  it('reads an unreadable value as Christian', () => {
    localStorage.setItem('lampas.otOrder', 'nonsense');
    expect(getOtOrder()).toBe('christian');
  });
});
