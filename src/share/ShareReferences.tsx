// src/share/ShareReferences.tsx — the Bible references in the words that were shared to Lampas (mw-s1dc0n.1): 'Bible references (N)', each one a link that opens
// the verse's card over the list (mw-5r3p30.697), whose Open goes to the Reader at the verse (a range at its first verse). In the order of the page by default, so he can go through them as he reads; the switch above the list
// puts them in Bible order, grouped under each book, and the choice is kept on the phone for the next share. The references of a shared picture (the find-refs grist,
// src/share/findRefs.ts, mw-s1dc0n.2) join the same list: while the grist reads, 'Finding Bible references...'; a failure is one line with 'Try again'. 'Save as a list' (SaveAsList.tsx, mw-9q8wp1.2) keeps the references showing, in the order showing, as a verse list; 'Play all' (lists/PlayAllBar.tsx, mw-9q8wp1.5) reads them in the order showing.
import { useMemo, useState } from 'react';
import { ReferenceLink } from '../markdown/ReferenceCard';
import { referenceUrl } from '../nav/links';
import { canonicalOf } from '../lists/canonical';
import { playableOf } from '../lists/passageOf';
import { findReferences, groupedByBook, listReferences, type FoundReference, type ListedReference, type RefsOrder } from '../nav/refsInText';
import type { PictureRefs } from './findRefs';
import { PlayAll } from '../lists/PlayAllBar';
import { SaveAsList } from './SaveAsList';

const KEY = 'lampas.shareRefsOrder';
const ORDERS: readonly { id: RefsOrder; label: string }[] = [
  { id: 'page', label: 'Page order' },
  { id: 'bible', label: 'Bible order' },
];

function savedOrder(): RefsOrder {
  try {
    return localStorage.getItem(KEY) === 'bible' ? 'bible' : 'page';
  } catch {
    return 'page';
  }
}

function keepOrder(order: RefsOrder): void {
  try {
    localStorage.setItem(KEY, order);
  } catch {
    // Storage refused: the next share opens in page order again.
  }
}

const LINK_CLASS = 'flex min-h-12 items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-2 text-lg font-medium text-accent active:bg-line';

/** What a link shows: the words as printed, and how many times the text names it. */
function Printed({ r }: { r: ListedReference }) {
  return (
    <>
      <span className="min-w-0 break-words">{r.printed}</span>
      {r.count > 1 ? (
        <>
          {' '}
          <span className="shrink-0 text-base text-muted">{`×${r.count}`}</span>
        </>
      ) : null}
    </>
  );
}

/** The link to the verse, a tap on which opens the card the tutor's references open (src/markdown/ReferenceCard.tsx, mw-5r3p30.697) over the list, which stays where it is: the
 *  verses in the view he reads in (English, the Weave or Greek; an Old Testament one in English) and Open, which opens the Reader on the chapter with the verse at the top (not the
 *  Verse view; Back returns to the list). The card is opened by a change of the app's own history entries, not of `location.hash`, whose popstate the open sheet would take for
 *  Back and cancel the share. An Old Testament reference opens the same card with its English (mw-uqlxea.3). A long press or a new tab has the https link. `replacing` is false where the list is a screen of its own (the Verse lists, src/lists/): Open then adds an entry after it, and Back returns to the list. */
export function RefLink({ r, replacing = true }: { r: ListedReference; replacing?: boolean }) {
  const href = referenceUrl(r.book, r.chapter, r.verse);
  const common = { written: r.printed, replacing, href, className: LINK_CLASS, data: { 'data-share-ref': r.ref } };
  // the card shows the first verse of a chapter or of a range of chapters, and its Play reads them whole (mw-fnvjof.18)
  const found = playableOf(r);
  return (
    <ReferenceLink {...common} found={found} listed>
      <Printed r={r} />
    </ReferenceLink>
  );
}

/** The section for what was shared: the references in its words `text` and, for a picture, what the grist found in it (`picture`, with `retry` for a failure). */
export function ShareReferences({ text, picture, retry }: { text?: string; picture?: PictureRefs; retry?: () => void }) {
  const [order, setOrder] = useState<RefsOrder>(savedOrder);
  // the words' references are listed whatever became of the picture (mw-s1dc0n.9); a failure keeps what the pictures that were read found
  const found = useMemo<FoundReference[]>(() => [...findReferences(text ?? ''), ...(picture && picture.status !== 'reading' ? picture.found : [])], [text, picture]);
  const listed = useMemo(() => listReferences(found, order), [found, order]);
  // the reading's own line stands under the list, so the links do not move when it goes
  const status =
    picture?.status === 'reading' ? (
      <p role="status" className="text-base text-muted">
        Finding Bible references...
      </p>
    ) : picture?.status === 'failed' ? (
      <>
        <p role="alert" className="text-base">
          {picture.line}
        </p>
        <button type="button" onClick={retry} className="min-h-12 w-full rounded-xl border border-line px-4 text-lg font-medium text-accent">
          Try again
        </button>
      </>
    ) : null;
  if (listed.length === 0) {
    return (
      <section data-share-refs aria-label="Bible references" className="space-y-2">
        {status ?? <p className="text-base text-muted">No Bible references found</p>}
      </section>
    );
  }
  return (
    <section data-share-refs aria-labelledby="share-refs-title" className="space-y-2">
      <h3 id="share-refs-title" className="text-lg font-semibold">{`Bible references (${listed.length})`}</h3>
      <div role="group" aria-label="Order of the references" className="grid grid-cols-2 gap-1 rounded-xl border border-line p-1">
        {ORDERS.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={order === o.id}
            onClick={() => {
              setOrder(o.id);
              keepOrder(o.id);
            }}
            className={`min-h-11 rounded-lg px-3 text-base font-medium ${order === o.id ? 'bg-accent text-accent-fg' : 'text-muted active:bg-line'}`}
          >
            {o.label}
          </button>
        ))}
      </div>
      <SaveAsList refs={listed.map(canonicalOf)} text={text} />
      <PlayAll refs={listed} followable={false} />
      {order === 'page' ? (
        <ul className="space-y-2">
          {listed.map((r) => (
            <li key={`${r.ref}-${r.lastVerse ?? r.lastChapter ?? ''}`}>
              <RefLink r={r} />
            </li>
          ))}
        </ul>
      ) : (
        groupedByBook(listed).map((g) => (
          <div key={g.book} role="group" aria-label={g.name} className="space-y-2">
            <h4 className="pt-1 text-base font-semibold text-muted">{g.name}</h4>
            <ul className="space-y-2">
              {g.refs.map((r) => (
                <li key={`${r.ref}-${r.lastVerse ?? r.lastChapter ?? ''}`}>
                  <RefLink r={r} />
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
      {status}
    </section>
  );
}
