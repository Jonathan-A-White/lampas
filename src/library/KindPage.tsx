// src/library/KindPage.tsx — one kind's page of the Library (#/library?kind=lexicon, docs/design/library-at-scale.md 3.4): every book of the kind in a control of Off | On | Pin, pinned
// first, then those on, then those off (and by name within each; a kind with Hebrew and Greek books, Lexicons and Grammars, in a Hebrew group then a Greek one), All on / All off, and a search over the kind (while one is typed the buttons read All shown on / All shown off and act on the rows shown only). A button that would change nothing (every book it acts on is On already, or Off) is dimmed, mw-qtu3zvz.196. The list is the shared SearchableList (src/ui/SearchableList.tsx), which
// does not re-sort under his thumb. A fourth pin is refused with a line under the book; a Bible shows the parts it is set for (NT, OT, Apocrypha, read from the three Settings keys) and "Set for…" asks
// which part (PartChoice.tsx); Devotionals have no Pin.
import { useState } from 'react';
import { setKind, setState, type ShelfState } from '../data/repositories';
import { backTo } from '../nav/route';
import { entriesOf, entryOf, type CatalogueEntry, type Kind } from '../resources/catalogue';
import { HeaderButton, ScreenHeader } from '../ScreenHeader';
import { SCREEN_NAMES } from '../tutor/screen';
import { useReportScreen } from '../tutor/screenContext';
import { openSetting } from '../settings/link';
import { useInterestLevels } from '../settings/useInterestLevels';
import { SearchableList } from '../ui/SearchableList';
import { ThreeStep } from '../ui/ThreeStep';
import { marksOf } from './bibleParts';
import { countLine, detailOf, headerCount, hiddenLine, infoOf, inSentence, LANGUAGES_LABEL, pinRefusal } from './kinds';
import { PartChoice } from './PartChoice';
import { TypedBible } from './TypedBible';
import { offeredEntries } from '../data/owned';
import { useBibles, useOwned, useShelf } from './useShelf';

const OPTIONS: Record<'pin' | 'on', readonly (readonly [string, string])[]> = {
  pin: [['off', 'Off'], ['on', 'On'], ['pinned', 'Pin']],
  on: [['off', 'Off'], ['on', 'On']],
};

const GROUP_LANGS = ['he', 'grc', 'en', 'both'] as const;
const GROUPS = ['Hebrew', 'Greek', 'English', 'Hebrew and Greek'] as const;

const BUTTON = 'min-h-12 rounded-lg border border-line px-4 text-base font-medium';

export function KindPage({ kind, book }: { kind: Kind; book?: string }) {
  const info = infoOf(kind);
  const states = useShelf();
  const bibles = useBibles();
  const owned = useOwned();
  const levels = useInterestLevels();
  // the Bible whose "Set for…" is open
  const [asking, setAsking] = useState<string | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  // the rows the search shows: All on / All off act on these only while a search is typed (mw-qtu3zvz.103)
  const [shown, setShown] = useState<{ ids: readonly string[]; searching: boolean }>({ ids: [], searching: false });
  // only the books of his import (or free with Logos) are listed, counted and ticked (mw-qtu3zvz.126)
  const entries = [...(owned === undefined ? [] : offeredEntries(entriesOf(kind), owned))].sort((a, b) => a.short.localeCompare(b.short));
  // a kind with books in both Hebrew and Greek (Lexicons, Grammars) is grouped Hebrew, then Greek, each in the order above (mw-5r3p30.1117)
  const grouped = entries.some((e) => e.lang === 'he') && entries.some((e) => e.lang === 'grc');
  const groupRank = (id: string): number => (grouped ? Math.max(0, GROUP_LANGS.indexOf(entryOf(id)!.lang)) : 0);
  const hidden = levels ? hiddenLine(kind, levels) : undefined;
  const chosen = book !== undefined && entryOf(book)?.kind === kind ? book : undefined;
  useReportScreen({
    name: SCREEN_NAMES.library,
    facts: [
      { label: 'Page', value: info.plural },
      { label: 'On', value: states ? countLine(kind, states, bibles) : '' },
    ],
  });

  const choose = async (entry: CatalogueEntry, to: string): Promise<void> => {
    const result = await setState(entry.resource, to as ShelfState);
    setRefused(result.ok ? null : entry.resource);
  };
  // the books All on / All off act on: the rows the search shows while one is typed, the whole kind otherwise
  const acting = shown.searching ? shown.ids : entries.map((e) => e.resource);
  // whether a bulk button would change nothing: every book it acts on already stands that way (a Pinned book reads as On, and All on leaves it Pinned). False while the shelf is read. The button is dimmed by this
  // answer and its tap goes by it (mw-qtu3zvz.196)
  const idle = (to: 'on' | 'off'): boolean => states !== undefined && acting.every((id) => ((states.get(id) ?? 'off') !== 'off') === (to === 'on'));
  const all = async (to: 'on' | 'off'): Promise<void> => {
    // a tap on a dimmed button changes nothing he can see, the line of a refused pin included. The shelf is written all the same: that changes nothing when the page is right, and loses no tap when the page is
    // a moment behind the shelf
    if (!idle(to)) setRefused(null);
    await setKind(kind, to, Date.now(), acting);
  };

  return (
    <>
      <ScreenHeader
        title={info.plural}
        back={<HeaderButton onClick={() => backTo('library')}>‹ Library</HeaderButton>}
        action={
          <span data-testid="kind-status" className="chrome-small text-muted">
            {states ? headerCount(kind, states, bibles) : ''}
          </span>
        }
      />
      <main className="screen min-h-0 flex-1 px-4">
        <p className="pt-3 text-base">{info.help}</p>
        {kind === 'bible' ? <TypedBible /> : null}
        {owned === undefined ? null : entries.length === 0 ? (
          entriesOf(kind).length === 0 ? (
            <>
              <p className="pt-3 text-base font-medium">No {inSentence(info.plural)} yet</p>
              <p className="text-base text-muted">Lampas has none of these in its catalogue yet.</p>
            </>
          ) : (
            <>
              <p className="pt-3 text-base font-medium">No {inSentence(info.plural)} in your list</p>
              <p className="text-base text-muted">Import your Logos list and the ones you own are listed here.</p>
            </>
          )
        ) : (
          <>
            <div className="flex flex-wrap gap-2 pt-3">
              {/* All on and All off; with a search typed, All shown on and All shown off. One that would change nothing is dimmed: it says so (aria-disabled) and still takes the thumb, so the tap lands on it and not on what is under it */}
              {kind === 'bible' ? null : (
                <>
                  <button type="button" className={`${BUTTON} aria-disabled:opacity-50`} aria-disabled={idle('on') ? true : undefined} onClick={() => void all('on')}>
                    {shown.searching ? 'All shown on' : 'All on'}
                  </button>
                  <button type="button" className={`${BUTTON} aria-disabled:opacity-50`} aria-disabled={idle('off') ? true : undefined} onClick={() => void all('off')}>
                    {shown.searching ? 'All shown off' : 'All off'}
                  </button>
                </>
              )}
            </div>
            {states && levels && hidden ? (
              <p data-testid="dial-hides" className="pt-3 text-base text-muted">
                {hidden.slice(0, hidden.indexOf(LANGUAGES_LABEL))}
                <button type="button" onClick={() => openSetting('languages')} className="relative inline text-left text-accent underline underline-offset-4 after:absolute after:-inset-x-1 after:-inset-y-2.5 after:content-['']">
                  {LANGUAGES_LABEL}
                </button>
                {hidden.slice(hidden.indexOf(LANGUAGES_LABEL) + LANGUAGES_LABEL.length)}
              </p>
            ) : null}
            {states && levels ? (
              <SearchableList
                key={kind}
                flat
                label={info.plural}
                noun={inSentence(info.singular)}
                items={entries.map((e) => ({ id: e.resource, name: e.short, also: [e.title, e.author, e.series].filter(Boolean).join(' ') }))}
                status={countLine(kind, states, bibles)}
                focus={chosen}
                onShown={(ids, searching) => setShown({ ids, searching })}
                rankOf={(id) => groupRank(id) * 3 + (states.get(id) === 'pinned' ? 0 : states.get(id) === 'on' ? 1 : 2)}
                groupOf={grouped ? (id) => GROUPS[groupRank(id)] : undefined}
                row={(item) => {
                  const entry = entryOf(item.id)!;
                  return (
                    <>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
                        <div className="min-w-0 flex-1">
                          <p className="title-wrap text-base font-medium">{entry.short}</p>
                          {detailOf(entry) ? <p className="title-wrap text-sm text-muted">{detailOf(entry)}</p> : null}
                          {info.steps === 'parts' && bibles && marksOf(entry.resource, bibles) ? (
                            <p data-testid="bible-marks" className="text-sm font-medium text-accent">
                              Set for {marksOf(entry.resource, bibles)}
                            </p>
                          ) : null}
                        </div>
                        {info.steps === 'parts' ? (
                          <button
                            type="button"
                            aria-label={`Set for… ${entry.short}`}
                            aria-expanded={asking === entry.resource}
                            className={BUTTON}
                            onClick={() => setAsking(asking === entry.resource ? null : entry.resource)}
                          >
                            Set for…
                          </button>
                        ) : (
                          <ThreeStep name={entry.short} current={states.get(entry.resource) ?? 'off'} options={OPTIONS[info.steps]} onChoose={(to) => void choose(entry, to)} />
                        )}
                      </div>
                      {info.steps === 'parts' && asking === entry.resource ? (
                        <div className="px-3 pb-2">
                          <PartChoice name={entry.short} resourceId={entry.resource} bibles={bibles} onChosen={() => setAsking(null)} />
                        </div>
                      ) : null}
                      {refused === entry.resource ? (
                        <p role="alert" className="px-3 pb-2 text-base text-bad">
                          {pinRefusal(entry)}
                        </p>
                      ) : null}
                    </>
                  );
                }}
              />
            ) : null}
          </>
        )}
      </main>
    </>
  );
}
