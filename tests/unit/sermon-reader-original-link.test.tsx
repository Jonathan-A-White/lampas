// The read-aloud sheet links to the page its words came from while it shows them (mw-ecpivg5.10: "I'd like to have a way of getting to the original from here"): 'Open the original ↗' under the title (below the
// credit line where there is one), in a new tab, with reading going on. When the words could not be had the sheet keeps its one 'Open on the web' and no second link. The service is a stubbed fetch.
import '@testing-library/jest-dom/vitest';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearBus } from '../../src/events/bus';
import { ENDURING_WORD_CREDIT } from '../../src/resources/enduringWord';
import { SermonReaderHost } from '../../src/sermons/SermonReader';
import { closeSermonText, openSermonText, serveTextOf } from '../../src/sermons/sermonText';
import { setSermonsUrl } from '../../src/services/sermons';
import { getReading, stopReading } from '../../src/speech/readAloud';
import { ASYNC_WAIT_MS as timeout } from '../support/timeouts';
import { ENGLISH_VOICE, stubSpeech } from '../support/fake-speech';

const BASE = 'https://sermons.test';
const WEB = 'https://ccel.org/ccel/spurgeon/sermons06.xxiv.html';
const PAGE = 'https://enduringword.com/bible-commentary/john-3/';
const PARAGRAPHS = ['Dear friends, we begin.', 'Then the work increases.'];
const LABEL = 'Open the original ↗';

const serve = (body: unknown, status = 200) =>
  vi.stubGlobal('fetch', () => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })));
const sheet = () => screen.getByRole('dialog');

beforeEach(() => {
  localStorage.clear();
  clearBus();
  stubSpeech([ENGLISH_VOICE]);
  setSermonsUrl(BASE);
  vi.stubGlobal('open', () => null);
});
afterEach(() => {
  cleanup();
  act(() => {
    closeSermonText();
    stopReading();
  });
  serveTextOf('enduring-word', false);
  setSermonsUrl(undefined);
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('a sermon whose words are shown', () => {
  it('offers the sermon page in a new tab, and reading goes on when it is tapped', async () => {
    serve({ id: '311', title: 'The Beginning, Increase, and End', source: 'spurgeon-ccel', url: WEB, paragraphs: PARAGRAPHS });
    render(<SermonReaderHost />);
    await act(async () => {
      openSermonText({ id: '311', source: 'spurgeon-ccel', title: 'The Beginning', open: { url: WEB }, opensIn: 'web' });
    });
    await screen.findByRole('heading', { name: 'The Beginning, Increase, and End' }, { timeout });
    const link = within(sheet()).getByRole('link', { name: LABEL });
    expect(link).toHaveAttribute('href', WEB);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
    // not among the read-aloud buttons
    expect(within(sheet()).getByRole('group', { name: 'Reading controls' })).not.toContainElement(link);
    expect(within(sheet()).queryByRole('link', { name: 'Open on the web' })).toBeNull();
    link.addEventListener('click', (e) => e.preventDefault());
    await act(async () => {
      await userEvent.click(link);
    });
    expect(getReading().status).toBe('reading');
  });

  it('offers a commentary section its own page, and keeps the credit line', async () => {
    serveTextOf('enduring-word');
    serve({ id: 'john-3', title: 'John 3', source: 'enduring-word', url: PAGE, paragraphs: PARAGRAPHS });
    render(<SermonReaderHost />);
    await act(async () => {
      openSermonText({ id: 'john-3', source: 'enduring-word', title: 'John 3', open: { url: PAGE }, opensIn: 'web' });
    });
    await screen.findByRole('heading', { name: 'John 3' }, { timeout });
    expect(within(sheet()).getByRole('link', { name: LABEL })).toHaveAttribute('href', PAGE);
    expect(within(sheet()).getByRole('link', { name: ENDURING_WORD_CREDIT })).toBeInTheDocument();
    const credit = sheet().querySelector('[data-enduring-credit]');
    expect(credit?.textContent).toBe(ENDURING_WORD_CREDIT);
  });
});

describe('when the words could not be had', () => {
  it('keeps the one Open on the web and adds no second link', async () => {
    serve({ error: 'no_text' }, 404);
    render(<SermonReaderHost />);
    await act(async () => {
      openSermonText({ id: '311', source: 'spurgeon-ccel', title: 'The Beginning', open: { url: WEB }, opensIn: 'web' });
    });
    await within(await screen.findByRole('dialog')).findByRole('link', { name: 'Open on the web' }, { timeout });
    expect(within(sheet()).queryByRole('link', { name: LABEL })).toBeNull();
    expect(within(sheet()).getAllByRole('link')).toHaveLength(1);
  });
});
