// tests/unit/reftagger-popup.test.ts — the blog's popup asks for a chapter's small file again after a failure that passes (mw-mr4xgrw.217): a dropped connection or a 5xx is not kept for the life of the
// page, a 404 is. The reader of the blog hovers the reference, leaves it and hovers it again.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { closePopup, listenForPopups } from '../../src/reftagger/popup';
import { MARK } from '../../src/reftagger/tagger';
import { ASYNC_WAIT_MS as timeout } from '../support/timeouts';

const ORIGIN = 'https://lampas.example';
const FILE = JSON.stringify({ t: 'Majority Standard Bible', v: { '25': 'Truly, truly, I tell you.' } });

const served = (): Response => new Response(FILE, { status: 200, headers: { 'Content-Type': 'application/json' } });

/** A tagged reference in a post. Each case names its own chapter, since the popup keeps what it is given for the life of the page. */
function link(chapter: number): HTMLAnchorElement {
  const a = document.createElement('a');
  a.setAttribute(MARK, '');
  a.href = `https://lampas.allmymind.org/#/?ref=John.${chapter}.25`;
  a.style.backgroundColor = 'rgb(255, 255, 255)';
  a.textContent = `John ${chapter}:25`;
  document.body.append(a);
  return a;
}

/** A mouse's pointer event: jsdom's carry no pointerType of their own. */
function point(type: 'pointerover' | 'pointerout', on: Element): void {
  const event = new MouseEvent(type, { bubbles: true });
  Object.defineProperty(event, 'pointerType', { value: 'mouse' });
  on.dispatchEvent(event);
}

const card = (): Element | null => document.querySelector('[data-lampas-popup]')?.shadowRoot?.querySelector('.card') ?? null;

/** Hovers the link until its card has its answer, gives the card's verses, then leaves it until the card is gone. */
async function hover(on: HTMLAnchorElement): Promise<string> {
  point('pointerover', on);
  await vi.waitFor(() => expect(card()).not.toBeNull(), { timeout });
  await vi.waitFor(() => expect(card()!.querySelector('.wait')).toBeNull(), { timeout });
  const text = card()!.querySelector('.body')?.textContent ?? '';
  point('pointerout', on);
  await vi.waitFor(() => expect(card()).toBeNull(), { timeout });
  return text;
}

beforeAll(() => listenForPopups(ORIGIN));
beforeEach(() => vi.stubGlobal('matchMedia', () => ({ matches: false })));
afterEach(() => {
  closePopup();
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

describe('the popup after a verse could not be fetched', () => {
  it('asks again on the second hover when the first fetch rejected, and shows the verse', async () => {
    const fetchMock = vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch')).mockImplementation(async () => served());
    vi.stubGlobal('fetch', fetchMock);
    const on = link(5);
    await expect(hover(on)).resolves.toBe('');
    await expect(hover(on)).resolves.toBe('Truly, truly, I tell you.');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('asks again on the second hover when the server answered 503', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response('', { status: 503 })).mockImplementation(async () => served());
    vi.stubGlobal('fetch', fetchMock);
    const on = link(6);
    await expect(hover(on)).resolves.toBe('');
    await expect(hover(on)).resolves.toBe('Truly, truly, I tell you.');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('asks for a file answering 404 once, where one answering 503 is asked for again', async () => {
    const asks = async (status: number, chapter: number): Promise<number> => {
      const fetchMock = vi.fn(async () => new Response('', { status }));
      vi.stubGlobal('fetch', fetchMock);
      const on = link(chapter);
      await hover(on);
      await hover(on);
      on.remove();
      return fetchMock.mock.calls.length;
    };
    expect({ 404: await asks(404, 7), 503: await asks(503, 8) }).toEqual({ 404: 1, 503: 2 });
  });
});
