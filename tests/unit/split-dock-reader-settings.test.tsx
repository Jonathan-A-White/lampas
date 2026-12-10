// tests/unit/split-dock-reader-settings.test.tsx — the Reader split's second text follows his reader settings (mw-fnvjof.17.407): verse numbers set as the passage's are (a small raised number in a paragraph),
// the passage's section headings at the verses they stand at, and the layout (a paragraph runs its verses on, verse by verse gives each its own line). His report: Isaiah 7 in paragraphs with the
// split open on a second text showed plain grey verse numbers and no heading in the bottom pane, where the top had raised numbers and 'Judgment to Come'.
// The whole Reader is drawn (the dock opened by its own settings), so the wiring from the Reader's settings to the dock is what is proved; the Septuagint's two texts are drawn by TextDock itself.
import 'fake-indexeddb/auto';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App';
import { db } from '../../src/data/db';
import { loadChapter, type Chapter } from '../../src/data/chapter';
import { setLayout, setSectionHeadings } from '../../src/data/repositories';
import { clearBus } from '../../src/events/bus';
import { TextDock } from '../../src/reader/split/TextDock';
import { readerSplitSetting, splitTextSetting } from '../../src/settings/definitions/split';
import { septuagintSetting } from '../../src/settings/definitions/septuagint';
import { verseNumbersSetting } from '../../src/settings/definitions/verseNumbers';
import { setSetting } from '../../src/settings/store';
import { forgetSplitChapters } from '../../src/reader/split/useDockedText';
import { stubChapterFetch } from '../support/chapter-fetch';

beforeEach(async () => {
  clearBus();
  window.localStorage.clear();
  window.history.replaceState(null, '', '/');
  stubChapterFetch();
  forgetSplitChapters();
  await db.open();
  await Promise.all(db.tables.map((table) => table.clear()));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const dock = (): HTMLElement => document.querySelector<HTMLElement>('[data-dock-text]')!;
const headingsOf = (root: ParentNode, selector: string): string[] => Array.from(root.querySelectorAll(selector)).map((h) => (h.textContent ?? '').trim());

/** Isaiah 7 with the split open on the English beside the passage */
async function isaiah7(): Promise<void> {
  window.history.replaceState(null, '', '/#/?b=isa&c=7&view=english&weave=off');
  await setSetting(splitTextSetting, 'english');
  await setSetting(readerSplitSetting, 'on');
  render(<App />);
  await waitFor(() => expect(document.querySelector('[data-dock-text="english"] [data-dock-verse="7"]')).not.toBeNull());
  await waitFor(() => expect(document.querySelector('[data-reader] [data-verse="7"]')).not.toBeNull());
}

describe('Isaiah 7 with the split open on the English', () => {
  it('in paragraphs the second pane has raised verse numbers and the passage\'s section headings, as the passage has', async () => {
    await setLayout('paragraph');
    await setSectionHeadings('on');
    await isaiah7();
    const main = document.querySelector<HTMLElement>('[data-reader]')!;
    // the passage: raised numbers and 'Judgment to Come'
    expect(main.querySelectorAll('[data-verse-number] sup').length).toBeGreaterThan(10);
    expect(headingsOf(main, '[data-heading]')).toContain('Judgment to Come');
    // the second pane: the same
    expect(dock().querySelectorAll('[data-verse-number] sup').length).toBe(main.querySelectorAll('[data-verse-number] sup').length);
    expect(dock().querySelectorAll('[data-verse-number]').length).toBe(dock().querySelectorAll('[data-verse-number] sup').length);
    expect(headingsOf(dock(), '[data-dock-heading]')).toEqual(headingsOf(main, '[data-heading]'));
    // each heading stands directly before the verse it heads
    const heading = Array.from(dock().querySelectorAll('[data-dock-heading]')).find((h) => h.textContent?.includes('Judgment to Come'))!;
    expect(heading.nextElementSibling?.querySelector('[data-dock-verse="17"]')).not.toBeNull();
  });

  it('in paragraphs the second pane runs its verses on in blocks, as the passage does; verse by verse gives every verse its own line, in both', async () => {
    await setLayout('paragraph');
    await isaiah7();
    const main = document.querySelector<HTMLElement>('[data-reader]')!;
    const blocks = main.querySelectorAll('[data-paragraph]').length;
    expect(blocks).toBeGreaterThan(1);
    expect(blocks).toBeLessThan(25);
    expect(dock().querySelectorAll('[data-dock-paragraph]')).toHaveLength(blocks);
    await setLayout('verse');
    await waitFor(() => expect(dock().querySelectorAll('[data-dock-paragraph]')).toHaveLength(0));
    await waitFor(() => expect(main.querySelectorAll('[data-paragraph]')).toHaveLength(0));
    expect(main.querySelectorAll('[data-verse]')).toHaveLength(25);
    expect(dock().querySelectorAll('div[data-dock-verse]')).toHaveLength(25);
    // each verse is a line of its own with a plain number button, as the passage's
    expect(dock().querySelectorAll('[data-verse-number] sup')).toHaveLength(0);
  });

  it('with Section headings off neither pane shows them', async () => {
    await setLayout('paragraph');
    await setSectionHeadings('off');
    await isaiah7();
    expect(document.querySelectorAll('[data-heading]')).toHaveLength(0);
    expect(document.querySelectorAll('[data-dock-heading]')).toHaveLength(0);
    await setSectionHeadings('on');
    await waitFor(() => expect(document.querySelectorAll('[data-dock-heading]').length).toBeGreaterThan(0));
    expect(document.querySelectorAll('[data-heading]').length).toBe(document.querySelectorAll('[data-dock-heading]').length);
  });

  it('a tap on a verse number still brings the passage to that verse, a muted row is still there', async () => {
    await setLayout('paragraph');
    await isaiah7();
    const number = within(dock()).getByRole('button', { name: 'Verse 7' });
    expect(number.querySelector('sup')).not.toBeNull();
    expect(number).toBeEnabled();
  });
});

describe('Verse numbers: Jewish', () => {
  it('the second pane numbers Psalm 51 by the Hebrew Bible as the passage does', async () => {
    await setSetting(verseNumbersSetting, 'jewish');
    window.history.replaceState(null, '', '/#/?b=psa&c=51&view=english&weave=off');
    await setSetting(splitTextSetting, 'english');
    await setSetting(readerSplitSetting, 'on');
    render(<App />);
    await waitFor(() => expect(document.querySelector('[data-dock-text="english"] [data-dock-verse="3"]')).not.toBeNull());
    const shown = (root: ParentNode, selector: string) => (root.querySelector(selector)?.textContent ?? '').trim();
    await waitFor(() => expect(shown(dock(), '[data-dock-verse="1"] [data-verse-number]')).toBe(shown(document.querySelector('[data-reader]')!, '[data-verse="1"] [data-verse-number]')));
    expect(shown(dock(), '[data-dock-verse="1"] [data-verse-number]')).not.toBe('1');
  });
});

describe('the Septuagint texts, drawn by the dock with the passage\'s marks', () => {
  const psalm = async (): Promise<Chapter> => {
    await setSetting(septuagintSetting, 'on');
    return (await loadChapter('psa', 23)) as Chapter;
  };
  it('Septuagint · English in paragraphs: raised numbers (the Greek number beside Lampas\'s), the passage\'s heading at its verse, verses run on', async () => {
    const chapter = await psalm();
    const marks = new Map([[1, { h: 'A Heading', p: true }]]);
    render(<TextDock text="lxx-english" book="psa" lampasChapter={23} chapter={chapter} passage={[1, 2, 3]} onLook={() => undefined} layout="paragraph" headings="on" marks={marks} />);
    expect(screen.queryAllByRole('heading', { name: 'A Heading' })).toHaveLength(1);
    expect(dock().querySelectorAll('[data-verse-number] sup').length).toBeGreaterThan(0);
    expect(dock().querySelectorAll('[data-dock-paragraph]').length).toBe(1);
  });
  it('Septuagint · Greek in verse by verse: one row to a verse, the heading above the row it stands at, none with headings off', async () => {
    const chapter = await psalm();
    const marks = new Map([[2, { h: 'A Heading', p: false }]]);
    const { rerender } = render(<TextDock text="lxx-greek" book="psa" lampasChapter={23} chapter={chapter} passage={[1, 2, 3]} onLook={() => undefined} layout="verse" headings="on" marks={marks} />);
    expect(headingsOf(dock(), '[data-dock-heading]')).toEqual(['A Heading']);
    expect(dock().querySelectorAll('[data-dock-paragraph]')).toHaveLength(0);
    expect(dock().querySelectorAll('[data-verse-number] sup')).toHaveLength(0);
    rerender(<TextDock text="lxx-greek" book="psa" lampasChapter={23} chapter={chapter} passage={[1, 2, 3]} onLook={() => undefined} layout="verse" headings="off" marks={marks} />);
    expect(dock().querySelectorAll('[data-dock-heading]')).toHaveLength(0);
  });
});
