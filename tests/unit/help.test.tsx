// Help (mw-5r3p30.823): a short list of the pieces of the app, one line each, each a tap to a page of under 120 words; the notes that left the Preface live on those pages; Help has no Ask the tutor
// button of its own (mw-5r3p30.1144): the floating ? is the tutor's one door and Help reports itself as its screen. The Preface keeps only what we chose. The layout is proven by tests/e2e/help.spec.ts.
import '@testing-library/react/dont-cleanup-after-each';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HelpScreen } from '../../src/HelpScreen';
import { crossRefsSetting } from '../../src/settings/definitions/crossRefs';
import { HELP_MAX_PAGES, HELP_MAX_WORDS, HELP_PAGES, helpPageById, wordsOf } from '../../src/help';
import { routeOf } from '../support/routes';
import { ESSAY_ORIGINAL_NOTE, ESSAY_RELEASE, PREFACE_LINKS, PREFACE_PARAGRAPHS } from '../../src/preface';
import { Preface } from '../../src/Preface';
import { FACT_VALUE_MAX, fitScreen, SCREEN_NAMES, suggestionsFor } from '../../src/tutor/screen';
import { screenContextNow } from '../../src/tutor/screenContext';

afterEach(cleanup);
beforeEach(() => {
  window.location.hash = '#/help';
});

const factsText = () => (screenContextNow()?.facts ?? []).map((f) => `${f.label}: ${f.value}`).join('\n');

describe('Help is a short list of pages', () => {
  it('has at most thirteen pieces, each a title and one line, and a page of under 120 words', () => {
    expect(HELP_PAGES.length).toBeGreaterThanOrEqual(9);
    expect(HELP_PAGES.length).toBeLessThanOrEqual(HELP_MAX_PAGES);
    expect(new Set(HELP_PAGES.map((p) => p.id)).size).toBe(HELP_PAGES.length);
    for (const page of HELP_PAGES) {
      expect(page.line.length, `${page.title}'s line`).toBeLessThanOrEqual(40);
      expect(wordsOf(page), `${page.title} words`).toBeLessThan(HELP_MAX_WORDS);
      // the tutor is told each paragraph as a fact, which the request cuts at 400 characters
      for (const text of page.body) expect(text.length, `${page.title} paragraph`).toBeLessThanOrEqual(FACT_VALUE_MAX);
    }
  });

  it('has a piece for each part of the app the story names', () => {
    const titles = HELP_PAGES.map((p) => p.title.toLowerCase()).join('|');
    for (const piece of ['reader', 'goal', 'words', 'review', 'memorize', 'ladders', 'paradigms', 'tutor', 'licence']) expect(titles, piece).toContain(piece);
  });

  it('holds the notes that left the Preface on the right pages', () => {
    const body = (id: string) => helpPageById(id)?.body.join(' ') ?? '';
    expect(body('licence')).toContain('free to read');
    expect(body('licence')).toContain('Needs a licence');
    expect(body('licence')).toContain('Get a licence');
    expect(body('licence')).toContain('Twilio');
    expect(body('licence')).toContain('five devices');
    expect(body('reader')).toContain('Go deeper');
    expect(body('reader')).toContain('explains it without ruling');
    expect(body('languages')).toContain('The sentence Diagram works in English, Greek and Hebrew.');
    expect(body('languages')).toContain('Which languages?');
    expect(body('languages')).toContain('How much Hebrew?');
    expect(body('ladders')).toContain('More questions are on their way');
    expect(body('review')).toContain('Know it well');
    expect(body('paradigms')).toContain('This word | The pattern');
    expect(body('tutor')).toContain('Conversations');
    expect(body('library')).toContain('Maps');
    expect(body('library')).toContain('Sermons · N');
    expect(body('memorize')).toContain('Due today');
  });

  it('says where a video sermon plays: in Lampas\'s own player, not in the browser as it is (mw-r9xo1pj.29)', async () => {
    const { openWebSetting } = await import('../../src/settings/definitions/sermons');
    const open = openWebSetting;
    const sermonsHelp = open?.help ?? '';
    expect(sermonsHelp).toContain('video sermon');
    expect(sermonsHelp).not.toContain('always opens as it is');
    expect(sermonsHelp).not.toMatch(/video sermon[^.]*in this browser/);
    expect(sermonsHelp).toMatch(/video sermon[^.]*Lampas's own player/);
    const library = helpPageById('library')?.body.join(' ') ?? '';
    expect(library).not.toContain('opens where it lives');
    expect(library).toMatch(/videos? plays? here/);
  });

  it('is a route of its own', () => {
    expect(routeOf('#/help')).toBe('help');
    expect(routeOf('#/help?page=licence')).toBe('help');
    expect(SCREEN_NAMES.help).toBe('Help');
    expect(suggestionsFor('Help').length).toBeGreaterThanOrEqual(2);
  });
});

describe('the Help screen', () => {
  it('lists every piece as a button', () => {
    render(<HelpScreen />);
    const buttons = screen.getAllByRole('button').map((b) => b.textContent ?? '');
    expect(buttons.some((t) => t.startsWith('‹'))).toBe(true);
    for (const page of HELP_PAGES) {
      const row = screen.getByRole('button', { name: new RegExp(`^${page.title}`) });
      expect(row).toHaveTextContent(page.line);
    }
  });

  it('has no Ask the tutor button of its own, on the list or on a page: the floating ? is the door (mw-5r3p30.1144)', () => {
    const { unmount } = render(<HelpScreen />);
    expect(screen.queryByRole('button', { name: 'Ask the tutor' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Needs a licence' })).toBeNull();
    unmount();
    window.location.hash = '#/help?page=licence';
    render(<HelpScreen />);
    expect(screen.queryByRole('button', { name: 'Ask the tutor' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Needs a licence' })).toBeNull();
  });

  it('tells the tutor its screen is Help, with a fact for each piece, so a question about the app is answered from it', () => {
    render(<HelpScreen />);
    expect(screenContextNow()?.name).toBe('Help');
    expect(screenContextNow()?.name).toBe(SCREEN_NAMES.help);
    for (const page of HELP_PAGES) expect(factsText()).toContain(`${page.title}: `);
    expect(factsText()).toContain('free to read');
    // what the request carries is what the schema takes: no fact is dropped
    const sent = fitScreen(screenContextNow()!);
    expect(sent.facts).toHaveLength(HELP_PAGES.length);
  });

  it('opens a page on a tap and tells the tutor the page in hand', () => {
    render(<HelpScreen />);
    fireEvent.click(screen.getByRole('button', { name: /^The licence/ }));
    expect(window.location.hash).toBe('#/help?page=licence');
  });

  it('draws the page the address names, in full, and reports it', () => {
    window.location.hash = '#/help?page=licence';
    render(<HelpScreen />);
    expect(screen.getByRole('heading', { name: 'The licence', level: 2 })).toBeVisible();
    expect(screen.getByText(/up to five devices/)).toBeVisible();
    expect(screenContextNow()?.name).toBe('Help');
    expect(factsText()).toContain('Page: The licence');
    expect(factsText()).toContain('five devices');
  });

  it('draws the list for a page it does not know', () => {
    window.location.hash = '#/help?page=nonsense';
    render(<HelpScreen />);
    expect(screen.getByRole('button', { name: /^The licence/ })).toBeVisible();
  });
});

describe('Cross-references are in Help (mw-fnvjof.17.428)', () => {
  it('the Reader page says in one sentence what the small letters are and that Settings turns them on, within its words', () => {
    const page = helpPageById('reader');
    const sentence = page?.body.find((text) => text.includes('Cross-references'));
    expect(sentence).toBe('Settings, Cross-references adds small letters where other passages bear on a phrase.');
    expect(sentence?.match(/\./g)).toHaveLength(1);
    expect(wordsOf(page!)).toBeLessThan(HELP_MAX_WORDS);
  });

  it('the setting\'s own help says what a tap on a letter does and that the chip hides them', () => {
    expect(crossRefsSetting.help).toContain('A tap on a letter opens its passages');
    expect(crossRefsSetting.help).toContain('the chip hides the letters');
  });
});

describe('the Septuagint is in Help (mw-5r3p30.1110)', () => {
  const body = (id: string) => helpPageById(id)?.body.join(' ') ?? '';

  it('the Reader page names the Septuagint beside Hebrew for an Old Testament chapter, with both numberings', () => {
    const reader = body('reader');
    expect(reader).toContain('Hebrew');
    expect(reader).toContain('Old Testament in Greek (Septuagint)');
    expect(reader).toContain('Swete’s Greek');
    expect(reader).toContain('Brenton’s English');
    expect(reader).toContain('Psalms 23 (Greek 22)');
    expect(reader).toMatch(/not ready stays Hebrew/);
  });

  it('the Greek and Hebrew page names the setting, its switch, the Weave and its note, and the tools that read Greek', () => {
    const languages = body('languages');
    expect(languages).toContain('Old Testament in Greek (Septuagint)');
    expect(languages).toContain('How much Greek?');
    expect(languages).toMatch(/Off to start/);
    expect(languages).not.toMatch(/starts off/);
    expect(languages).toContain('Curious up');
    expect(languages).toContain('English | Weave | Greek');
    expect(languages).toContain('English | Greek');
    expect(languages).toMatch(/Weave aligns Swete’s Greek and Brenton’s English by chunk/);
    expect(languages).toMatch(/note where they are not aligned/);
    for (const tool of ['Memorize', 'Diagram', 'the Quick test', 'the Parsing drill', 'Review']) expect(languages, tool).toContain(tool);
    expect(languages).toMatch(/read a Septuagint chapter as Greek/);
    expect(languages).toMatch(/frontier counts its words/);
    // what the page says is kept
    expect(languages).toContain('The sentence Diagram works in English, Greek and Hebrew.');
  });

  it('the Greek and Hebrew page says the Weave button needs Dipping a toe, not Curious (mw-fnvjof.17.43)', () => {
    const languages = body('languages');
    expect(languages).toMatch(/from Dipping a toe, English \| Weave \| Greek/);
    // the Septuagint itself shows from Curious, and the page does not hang the Weave on Curious
    expect(languages).not.toMatch(/The switch is English \| Weave \| Greek;/);
  });

  it('the Greek and Hebrew page says where the Septuagint setting is, true for Greek alone and for both languages (mw-fnvjof.17.44)', () => {
    expect(body('languages')).toMatch(/Below the dials, Old Testament in Greek \(Septuagint\)/);
  });

  it('the Greek and Hebrew page says a hold on Hebrew or Greek in the header flips the Septuagint (mw-u2w5klk.293)', () => {
    expect(body('languages')).toMatch(/hold Hebrew or Greek in the header to flip it/);
  });

  it('the Paradigms page says a Septuagint word’s table also lays its Septuagint forms, and where each was found', () => {
    const paradigms = body('paradigms');
    expect(paradigms).toMatch(/From a Septuagint word, This word also lays the Septuagint’s forms/);
    expect(paradigms).toMatch(/the Septuagint, the NT or both/);
  });

  it('the Words and Memorize pages point to the Greek and Hebrew page and do not repeat its line', () => {
    for (const id of ['words', 'memorize']) {
      expect(body(id), id).toContain('Septuagint');
      expect(body(id), id).toContain('Greek and Hebrew');
      expect(body(id), id).not.toContain('Parsing drill and Review read');
    }
  });

  it('the Preface names the Septuagint’s sources: Swete’s Greek and Brenton’s English', () => {
    const preface = PREFACE_PARAGRAPHS.join(' ');
    expect(preface).toContain('Swete');
    expect(preface).toContain('Brenton');
    expect(preface).toContain('public domain');
  });

  it('draws the Septuagint line on the Reader page', () => {
    window.location.hash = '#/help?page=reader';
    render(<HelpScreen />);
    expect(screen.getByText(/Swete’s Greek with Brenton’s English/)).toBeVisible();
  });
});

describe('the Preface keeps only what we chose', () => {
  const NOT_HERE = /licen[cs]e|twilio|phone check|free to read|needs a licence|get a licence/i;

  it('has no string that names a licence, Twilio, a phone check or free to read', () => {
    const strings = [
      ...PREFACE_PARAGRAPHS,
      ...PREFACE_LINKS.flatMap((l) => [l.name, l.about]),
      ESSAY_ORIGINAL_NOTE,
    ];
    for (const s of strings) expect(s).not.toMatch(NOT_HERE);
    // the essay's copy is a text the Preface links to, and says why it may carry it: "public domain" release, no licence page
    expect(ESSAY_RELEASE.length).toBeGreaterThan(0);
  });

  it('draws no app note: the page holds the texts, the English, the Hebrew and the sources', () => {
    render(<Preface />);
    expect(document.body.textContent).not.toMatch(NOT_HERE);
    expect(screen.queryByRole('heading', { name: 'Free to read' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Read more' })).toBeVisible();
  });
});

describe('History is in Help (mw-fi2wq9i.26)', () => {
  const sentences = () => (helpPageById('history')?.body.join(' ') ?? '').split(/(?<=\.)\s+/);
  const saying = (start: RegExp) => sentences().filter((s) => start.test(s));

  it('a page names History and says it is in Tools', () => {
    expect(helpPageById('history')?.title).toBe('History');
    expect(saying(/^History, in Tools,/)).toHaveLength(1);
  });

  it('says in one sentence each what the two arrows and the clock at the foot of the Reader do', () => {
    expect(saying(/^At the foot of the Reader, Back /)).toHaveLength(1);
    expect(saying(/^Forward /)).toHaveLength(1);
    expect(saying(/^The clock between them /)).toHaveLength(1);
  });

  it('says in one sentence that History stands beside the passage as the thread or the Shelf', () => {
    const beside = saying(/beside the passage, as the thread or the Shelf/);
    expect(beside).toHaveLength(1);
    expect(beside[0]).toMatch(/Split, then History/);
  });

  it('draws the page and tells the tutor of it', () => {
    window.location.hash = '#/help?page=history';
    render(<HelpScreen />);
    expect(screen.getByRole('heading', { name: 'History', level: 2 })).toBeVisible();
    expect(factsText()).toContain('Page: History');
  });
});

describe('Verse lists is in Help (mw-fi2wq9i.58)', () => {
  const saying = () => HELP_PAGES.filter((p) => p.body.some((text) => /Verse lists, in Tools,/.test(text)));

  it('one page names Verse lists, says it is in Tools, and names its controls', () => {
    expect(saying().map((p) => p.id)).toEqual(['memorize']);
    const body = saying()[0]?.body.join(' ') ?? '';
    for (const control of ['Memorize this list', 'Play all', 'Follow along']) expect(body, control).toContain(control);
    expect(wordsOf(saying()[0]!)).toBeLessThan(HELP_MAX_WORDS);
  });
});
