// @vitest-environment jsdom
// tests/unit/talk-bar-open-mic.test.tsx — the microphone that stays open after he lets go (mw-06ggew.30, voice-kit mw-06ggew.27): a press made the moment the Talk
// bar is drawn was wiped by a late effect, so letting go called nothing. No act() and no testing-library here: act flushes React's effects before the press can land,
// which hides the fault. The microphone is voice-kit's honest one (tests/support/fake-mic.ts stubMic), on a clock the test moves.
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HeldTalkBar } from '../../src/talk/Bars';
import { useTalkHold } from '../../src/talk/useTalkHold';
import { stubMic, type StubbedMic } from '../support/fake-mic';
import { ASYNC_WAIT_MS } from '../support/timeouts';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = false;

let mic: StubbedMic;
let box: HTMLDivElement;
let root: Root;

beforeEach(() => {
  mic = stubMic();
  box = document.body.appendChild(document.createElement('div'));
  root = createRoot(box);
});

afterEach(() => {
  root.unmount();
  box.remove();
  mic.honest.uninstall();
  vi.unstubAllGlobals();
});

function Strip({ sent, kept }: { sent: string[]; kept: string[] }) {
  const hold = useTalkHold((text) => sent.push(text), { onKept: (text) => kept.push(text) });
  return <HeldTalkBar hold={hold} />;
}

/** The bar, in the microtask after it is drawn: after React's commit and before that draw's passive effects. */
function drawn(): Promise<HTMLButtonElement> {
  return new Promise((resolve) => {
    const observer = new MutationObserver(() => {
      const bar = box.querySelector('button');
      if (!bar) return;
      observer.disconnect();
      resolve(bar);
    });
    observer.observe(box, { childList: true, subtree: true });
  });
}

const send = (button: Element, type: string) => button.dispatchEvent(new MouseEvent(type, { bubbles: true }));

describe('a press the moment the Talk bar is drawn', () => {
  it('letting go sends the words and closes the microphone', async () => {
    const sent: string[] = [];
    const kept: string[] = [];
    const bar = drawn();
    root.render(<Strip sent={sent} kept={kept} />);
    const button = await bar;
    send(button, 'pointerdown');
    // the hold is on the screen, so every effect of the first draw has run (React runs them before it draws again)
    await vi.waitFor(() => expect(button.textContent).not.toContain('Hold to talk'), { timeout: ASYNC_WAIT_MS });
    let ended = false;
    mic.honest.recognitions[0].addEventListener('end', () => {
      ended = true;
    });
    // the recogniser opens and he says the whole sentence, then lets go before the silence that would end it by itself
    mic.advance(300 + mic.honest.clip.durationMs + 100);
    send(button, 'pointerup');
    mic.advance(200);
    expect(ended).toBe(true);
    await vi.waitFor(() => expect(button.dataset.state).toBe('idle'), { timeout: ASYNC_WAIT_MS });
    await vi.waitFor(() => expect(sent).toHaveLength(1), { timeout: ASYNC_WAIT_MS });
    expect(sent).toEqual([mic.transcript]);
    expect(kept).toEqual([]);
    expect(mic.honest.recognitions).toHaveLength(1);
  });
});
