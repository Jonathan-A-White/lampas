// tests/unit/form-helper-hold-cut-off.test.tsx — words typed or said in 'Let the tutor do it' and not yet replied are kept when he leaves before Reply (mw-mdjddoi):
// Stop helping, the form closed, the key lock, a form with no command becoming ready. They are kept per form and shown in the box again, never sent by themselves.
// The hold cases are the Talk sheet's (tests/unit/talk-hold-cut-off.test.tsx) on the helper's Composer. The tutor is faked at askTalk.
import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APPROACH_FORM } from '../../src/formHelper/approachForm';
import { FormHelper, START_LABEL } from '../../src/formHelper/FormHelper';
import { FORM_START } from '../../src/formHelper/formHelper';
import { BOOK_FORM } from '../../src/library/bookForm';
import { formDraftKey, readDraft, writeDraft } from '../../src/ui/unsentDraft';
import { FakeRecognizer, result, stubRecognizer } from '../support/fake-recognizer';
import { afterTurns } from '../support/turns';

const asked = vi.hoisted(() => ({ messages: [] as string[] }));
vi.mock('../../src/services/deviceKey', () => ({ getDeviceKeyBytes: () => new Uint8Array(32) }));
vi.mock('../../src/services/talk', async (original) => ({
  ...(await original<typeof import('../../src/services/talk')>()),
  askTalk: async (request: { question: string }) => {
    asked.messages.push(request.question);
    return { answer: 'Which book would you like?', words: [] };
  },
}));

const KEY = formDraftKey(BOOK_FORM.name);
const OTHER = formDraftKey(APPROACH_FORM.name);
const TYPED = 'The grammar by Wallace';
const SAID = 'the one about the cases';

beforeEach(() => {
  window.localStorage.clear();
  asked.messages = [];
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const settle = () => act(() => afterTurns());
const helper = (values: Record<string, string> = {}) => <FormHelper form={BOOK_FORM} values={values} onFill={() => undefined} />;
const box = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Your answer' });
const type = (words: string) => fireEvent.change(box(), { target: { value: words } });

async function start(): Promise<void> {
  fireEvent.click(screen.getByRole('button', { name: START_LABEL }));
  await screen.findByText('Which book would you like?');
  await settle();
}

async function open() {
  const view = render(helper());
  await start();
  return view;
}

describe('words typed in the form helper and not replied', () => {
  it('are in the box again after Stop helping and a new start, and nothing is sent', async () => {
    await open();
    type(TYPED);
    fireEvent.click(screen.getByRole('button', { name: 'Stop helping' }));
    await start();
    expect(box().value).toBe(TYPED);
    expect(asked.messages).toEqual([FORM_START, FORM_START]);
  });

  it('are in the box again after the form is closed and opened', async () => {
    const view = await open();
    type(TYPED);
    view.unmount();
    await open();
    expect(box().value).toBe(TYPED);
    expect(asked.messages).toEqual([FORM_START, FORM_START]);
  });

  it('are still in the box when a form with no command becomes ready and then is not', async () => {
    const view = await open();
    type(TYPED);
    view.rerender(helper({ title: 'A grammar' }));
    expect(screen.queryByRole('textbox', { name: 'Your answer' })).toBeNull();
    view.rerender(helper());
    expect(box().value).toBe(TYPED);
  });

  it('leave another form its own draft', async () => {
    writeDraft(OTHER, 'another form');
    const view = await open();
    type(TYPED);
    view.unmount();
    expect(readDraft(KEY)).toBe(TYPED);
    expect(readDraft(OTHER)).toBe('another form');
  });

  it('leave no draft once Reply has sent them', async () => {
    await open();
    type(TYPED);
    expect(readDraft(KEY)).toBe(TYPED);
    fireEvent.click(screen.getByRole('button', { name: 'Reply' }));
    await settle();
    expect(asked.messages).toContain(TYPED);
    expect(box().value).toBe('');
    expect(readDraft(KEY)).toBe('');
  });
});

describe('a hold of the form helper cut off', () => {
  beforeEach(() => {
    stubRecognizer();
  });

  /** Presses the bar and says `words` into the recogniser, the finger still down. */
  async function holdAndSay(words: string): Promise<{ bar: HTMLElement; recogniser: FakeRecognizer }> {
    const bar = screen.getByRole('button', { name: /Hold to answer/ });
    fireEvent.pointerDown(bar);
    await settle();
    const recogniser = FakeRecognizer.last();
    act(() => {
      recogniser.open();
      recogniser.say([result(words, false)]);
    });
    return { bar, recogniser };
  }

  it('by the form going away leaves the words in that form draft, once, and sends nothing', async () => {
    writeDraft(OTHER, 'another form');
    const view = await open();
    await holdAndSay(SAID);
    view.unmount();
    await settle();
    expect(readDraft(KEY)).toBe(SAID);
    expect(readDraft(OTHER)).toBe('another form');
    expect(asked.messages).toEqual([FORM_START]);
    await open();
    expect(box().value).toBe(SAID);
  });

  it('by Stop helping leaves the words in the box for the next start', async () => {
    await open();
    await holdAndSay(SAID);
    fireEvent.click(screen.getByRole('button', { name: 'Stop helping' }));
    await settle();
    await start();
    expect(box().value).toBe(SAID);
    expect(readDraft(KEY)).toBe(SAID);
    expect(asked.messages).toEqual([FORM_START, FORM_START]);
  });

  it('let go of just before Stop helping is not sent, and waits in the box', async () => {
    await open();
    const { bar, recogniser } = await holdAndSay(SAID);
    FakeRecognizer.endsOnStop = false;
    fireEvent.pointerUp(bar, { clientX: 10, clientY: 10 });
    fireEvent.click(screen.getByRole('button', { name: 'Stop helping' }));
    await act(async () => recogniser.onend?.());
    await settle();
    expect(readDraft(KEY)).toBe(SAID);
    expect(asked.messages).toEqual([FORM_START]);
    await start();
    expect(box().value).toBe(SAID);
  });

  it('whose words come once the form is open again adds them after what was typed there', async () => {
    const view = await open();
    const { bar, recogniser } = await holdAndSay(SAID);
    FakeRecognizer.endsOnStop = false;
    fireEvent.pointerUp(bar, { clientX: 10, clientY: 10 });
    view.unmount();
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Type an answer' }));
    type(TYPED);
    await act(async () => recogniser.onend?.());
    await settle();
    expect(box().value).toBe(`${TYPED} ${SAID}`);
    expect(readDraft(KEY)).toBe(`${TYPED} ${SAID}`);
    expect(asked.messages).toEqual([FORM_START, FORM_START]);
  });
});
