// tests/unit/talk-hold-cut-off.test.tsx — words said in a hold cut off by leaving the talk (Back, Done, the key lock) are kept in its box (mw-tnt8taa).
// voice-kit hands them to the Composer as the sheet goes (mw-jy62iub), which calls onTextChange with the whole box; a sheet already gone has no state to set
// and no effect to write its draft, so the draft is written at once. Nothing is ever sent by it.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TalkSheet } from '../../src/Talk';
import { NO_CHAPTER } from '../../src/data/chapter';
import type { TalkScope } from '../../src/services/talk';
import { keepWords, registerKeeper } from '../../src/talk/keptWords';
import { HeldTalkBar } from '../../src/talk/Bars';
import { useTalkHold } from '../../src/talk/useTalkHold';
import { readDraft, talkDraftKey, writeDraft } from '../../src/ui/unsentDraft';
import { FakeRecognizer, result, stubRecognizer } from '../support/fake-recognizer';
import { afterTurns } from '../support/turns';

const TALK = 'talk.1';
const KEY = talkDraftKey(TALK);
const OTHER = talkDraftKey('talk.2');
const SAID = 'and give us peace';
const scope: TalkScope = { title: 'Romans 8', chapter: NO_CHAPTER, verse: null, free: TALK, screen: { name: 'Talk', facts: [] } };

beforeEach(() => {
  window.localStorage.clear();
  stubRecognizer();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const settle = () => act(() => afterTurns());

function openSheet(onSay = vi.fn()) {
  const view = render(<TalkSheet scope={scope} talkRef={TALK} state={undefined} onSay={onSay} onHelp={vi.fn()} onAskTerm={vi.fn()} onClose={vi.fn()} />);
  return { ...view, onSay };
}

const box = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Your message' });

/** Presses the bar and says `words` into the recogniser, the finger still down. */
async function holdAndSay(words: string | null): Promise<{ bar: HTMLElement; recogniser: FakeRecognizer }> {
  const bar = screen.getByRole('button', { name: /Hold to talk/ });
  fireEvent.pointerDown(bar);
  await settle();
  const recogniser = FakeRecognizer.last();
  act(() => {
    recogniser.open();
    if (words !== null) recogniser.say([result(words, false)]);
  });
  return { bar, recogniser };
}

describe('a hold of the Talk sheet cut off by the sheet going away', () => {
  it('leaves the words heard in the draft of its talk, and sends nothing', async () => {
    writeDraft(OTHER, 'another talk');
    const sheet = openSheet();
    await holdAndSay(SAID);
    sheet.unmount();
    await settle();
    expect(readDraft(KEY)).toBe(SAID);
    expect(readDraft(OTHER)).toBe('another talk');
    expect(sheet.onSay).not.toHaveBeenCalled();
  });

  it('adds them once, after the words already typed, and the next opening shows them', async () => {
    const sheet = openSheet();
    await holdAndSay(SAID);
    // words are in the box already (the bar is hidden once they are, so they land under his finger)
    act(() => keepWords('Lord, hear me'));
    expect(readDraft(KEY)).toBe('Lord, hear me');
    sheet.unmount();
    await settle();
    expect(readDraft(KEY)).toBe(`Lord, hear me ${SAID}`);
    expect(sheet.onSay).not.toHaveBeenCalled();
    openSheet();
    expect(box().value).toBe(`Lord, hear me ${SAID}`);
  });

  it('a hold that heard nothing leaves the draft as it was', async () => {
    const sheet = openSheet();
    await holdAndSay(null);
    act(() => keepWords('Lord, hear me'));
    sheet.unmount();
    await settle();
    expect(readDraft(KEY)).toBe('Lord, hear me');
    expect(sheet.onSay).not.toHaveBeenCalled();
  });
});

describe('words that come after the sheet is gone', () => {
  /** He lets go, leaves before the recogniser has settled, and the words come later (`end` delivers them). */
  async function releaseAndLeave() {
    const sheet = openSheet();
    const { bar, recogniser } = await holdAndSay(SAID);
    FakeRecognizer.endsOnStop = false;
    fireEvent.pointerUp(bar, { clientX: 10, clientY: 10 });
    sheet.unmount();
    const end = async () => {
      await act(async () => recogniser.onend?.());
      await settle();
    };
    return { sheet, end };
  }

  it('are kept in the draft where the talk has not been opened again', async () => {
    const { sheet, end } = await releaseAndLeave();
    await end();
    expect(readDraft(KEY)).toBe(SAID);
    expect(sheet.onSay).not.toHaveBeenCalled();
  });

  it('are added after what was typed in the talk opened again, and go in its field', async () => {
    const { sheet, end } = await releaseAndLeave();
    const again = openSheet();
    fireEvent.click(screen.getByRole('button', { name: 'Type a message' }));
    fireEvent.change(box(), { target: { value: 'What is grace?' } });
    await end();
    expect(box().value).toBe(`What is grace? ${SAID}`);
    expect(readDraft(KEY)).toBe(`What is grace? ${SAID}`);
    expect(sheet.onSay).not.toHaveBeenCalled();
    expect(again.onSay).not.toHaveBeenCalled();
  });

  it('are added to newer words left in the draft by a talk opened and closed again', async () => {
    const { end } = await releaseAndLeave();
    const again = openSheet();
    fireEvent.click(screen.getByRole('button', { name: 'Type a message' }));
    fireEvent.change(box(), { target: { value: 'What is grace?' } });
    again.unmount();
    await end();
    expect(readDraft(KEY)).toBe(`What is grace? ${SAID}`);
  });
});

describe('a hold outside the Talk sheet cut off by its screen going away', () => {
  function Strip() {
    return <HeldTalkBar hold={useTalkHold(vi.fn())} />;
  }

  // voice-kit now hands these words on too; they are not to turn up later in some talk's box
  it('keeps nothing for the next talk, as before', async () => {
    const view = render(<Strip />);
    await holdAndSay(SAID);
    view.unmount();
    await settle();
    const kept: string[] = [];
    registerKeeper((words) => kept.push(words))();
    expect(kept).toEqual([]);
  });
});
