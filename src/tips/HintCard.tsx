// src/tips/HintCard.tsx — draws the tip pwa-kit/tips says is next for an event (src/tips/hints.ts): one quiet line and Got it,
// which dismisses it for good. Nothing at all when there is none, or with the Tips setting Off.
import { useLiveQuery } from 'dexie-react-hooks';
import type { tips } from 'pwa-kit/tips';
import { useEffect, useState } from 'react';
import { getTips } from '../data/repositories';
import { without } from '../data/without';
import { hints } from './hints';

/** `once`: the tip is counted as seen as it is drawn, so it never comes back, with Got it or without (a tip about a state that is left, not a screen that opens again). */
export function HintCard({ event, className, once = false }: { event: string; className?: string; once?: boolean }) {
  const setting = useLiveQuery(() => without('the Tips setting', getTips), []);
  const [tip, setTip] = useState<tips.Tip | null>(null);
  useEffect(() => {
    let current = true;
    void hints.nextTip(event).then((next) => current && setTip(next));
    return () => {
      current = false;
    };
  }, [event]);
  const shown = setting === 'on' && tip !== null;
  const id = tip?.id;
  useEffect(() => {
    if (once && shown && id) void hints.dismiss(id);
  }, [once, shown, id]);
  if (!shown || !tip) return null;
  return (
    <aside role="note" data-hint-card={tip.id} className={`flex items-center gap-2 rounded-xl border border-line px-3 ${className ?? ''}`}>
      <p className="min-w-0 flex-1 py-1 text-sm">
        <span className="font-semibold">Tip: </span>
        {tip.text}
      </p>
      <button
        type="button"
        onClick={() => {
          setTip(null);
          void hints.dismiss(tip.id);
        }}
        className="min-h-11 shrink-0 rounded-lg px-3 text-base font-medium text-accent active:bg-line"
      >
        Got it
      </button>
    </aside>
  );
}
