# The paradigm epic's shared parts (mw-irpgqi)

The audit the Governor asked for (mw-irpgqi.2, his words of 2026-10-21 11:51Z: reuse shared components, do not repeat the same code all over).
Written before the code of mw-irpgqi.2, kept true by it. Every component named here exists at its path after mw-irpgqi.2 lands; mw-irpgqi.3 and
mw-irpgqi.4 reuse what the last section says and add nothing this file does not list without adding it here.

<!-- toc -->

- [What the app already had, and the epic uses](#what-the-app-already-had-and-the-epic-uses)
- [What mw-irpgqi.2 makes, shared](#what-mw-irpgqi2-makes-shared)
- [Fill the table, the Drill reversed (mw-fnvjof.17.316)](#fill-the-table-the-drill-reversed-mw-fnvjof17316)
- [Duplicates mw-irpgqi.2 removes](#duplicates-mw-irpgqi2-removes)
- [What mw-irpgqi.3 must reuse](#what-mw-irpgqi3-must-reuse)
- [What mw-irpgqi.4 must reuse](#what-mw-irpgqi4-must-reuse)
- [The pure core is learn-kit/table's (mw-g2cslw4.2)](#the-pure-core-is-learn-kittables-mw-g2cslw42)

<!-- /toc -->

## What the app already had, and the epic uses

| Component | File | Props or shape | Who calls it |
| --- | --- | --- | --- |
| `ScreenHeader`, `HeaderButton` | `src/ScreenHeader.tsx` | `{title, subtitle?, back, action?}`; a text button | every screen's bar; the table screen puts the extent switch in `action` |
| `SettingRow`, `RowName`, `MoreHelp`, `Section` | `src/settings/controls/SettingRow.tsx` | a Settings row's frame, its name above its chips, its help | every Settings control; the new How much of a table row |
| `ChipRow` | `src/settings/controls/SettingRow.tsx` | `{name, current, options, settingKey}`: the chips of one setting, written through `writeSetting` | the Weave, New words, Talk and Handwriting rows; the extent chips (below) |
| `SelfGrade` | `src/ui/SelfGrade.tsx` | Show, then two grade buttons (`I knew it` / `Not yet`) | Review's word and grammar flashcards; the Drill's Had it / Missed are its grade buttons (below) |
| `IdeaSheet`, `WordSheet` | `src/IdeaSheet.tsx`, `src/WordSheet.tsx` | the idea's sheet; a word's sheet | the Needs line's Go to buttons open them over the table (mw-svw421.25) |
| `oneTap`, `justTapped`, `useSettled` | `src/ui/settle.ts` | one tap per settle moment | every flip control of the table screen |
| `bringIntoScrollBox` | `src/ui/reveal.ts` | scrolls an element into a `.screen` box | the word's lit cell (mw-irpgqi.1) |
| `paradigmOf`, `paradigmHash`, `openParadigm`, `ParadigmAddress` | `src/nav/route.ts` | the table screen's address: table, mode, cell, word, parse | the word sheet, the idea sheet, Review's See the table, the screen itself |
| `cellName`, `cellsOf`, `isAvailable`, `missingIdeas`, `paradigmOfWord`, `tableFor` | `src/data/paradigms/index.ts` | pure: a cell's name, which cells are his, a word's table and cell | the screen, Review's draw (`cells.ts`), the word sheet |
| `PARADIGM_KIND`, `cellPrompt`, `spokenForm`, `drawCellQuestions` | `src/data/paradigms/cells.ts` | the Review kind of a table; a cell in plain words; what the voice says | Review (`src/review/kinds.ts` PARADIGM); the Drill's grade line names the cell with `cellPrompt` |
| `needsOf`, `needsText` | `src/data/paradigms/needs.ts` | what a locked cell still needs | the Needs line |
| `recordReview`, `writeReview`, `ensureScheduled`, `reviewsOf` | `src/data/repositories/reviews.ts` | the back-off schedule's writes | Review; Drill this table; the Drill's miss (below) |
| `askTheTutor` + `paradigmQuestion`, `ParadigmFocus`, `paradigmTalk` | `src/tutor/askNow.ts`, `src/services/talk.ts`, `src/ParadigmsScreen.tsx` | the one tutor entry of a screen: opens the round control's sheet over the screen; a table reports its table, mode, cell in focus and word, and its talk is kept per table (mw-irpgqi.3 replaced the Reader's `askAboutParadigm`) | Ask the tutor on the list and the table screen; mw-irpgqi.4's This word view |
| `useSetting`, `getSetting`, `setSetting` | `src/settings/store.ts` | a declared setting, read live | the screen reads the extent with it |
| `greekLang`, `GREEK_LANG` | `src/script/greekLang.ts` | the `lang` attributes of a Greek span | every Greek cell |

## What mw-irpgqi.2 makes, shared

| Component | File | Props or shape | Who calls it |
| --- | --- | --- | --- |
| `GrammarExtent`, `EXTENTS`, `DEFAULT_EXTENT`, `withinExtent`, `EXTENT_LABELS` | `src/data/grammar/extent.ts` | the three extents (`any`, `solid+frontier`, `solid`), most to least, and the ONE rule 'is this idea's level within the extent' | `formPasses` (the Weave and the picker), `isAvailable` and `standingOf` (the tables), the extent settings |
| `EXTENT_SETTINGS`, `extentOf`, `paradigmExtentSetting` | `src/settings/definitions/grammarExtent.ts` | the settings whose choices are extents (`weaveGrammar`, `pickerGrammar`, `paradigmExtent`): each one's stored values, labels and the extent each stands for; the new setting's definition | the registry's entries, the controls, the table screen |
| `ExtentChips`, `GrammarExtentControl` | `src/settings/controls/grammarExtent.tsx` | `ExtentChips {settingKey, name, current, size?}`: `ChipRow` over `EXTENT_SETTINGS`; the Settings row of How much of a table | the Weave's Grammar row (`weave.tsx`), New words at (`newWords.tsx`), the How much of a table row, the table screen's header switch |
| `useParadigmExtent`, `useExtentSetting` | `src/settings/useExtent.ts` | How much of a table, live; any extent setting's value and extent, live | the table screen and the list; mw-irpgqi.4's This word view |
| `Chips` | `src/ui/Chips.tsx` | `{name, current, options, onChoose}`: the segmented chips (`ChipRow` is `Chips` bound to a setting) | `ChipRow`; the Learn \| Drill switch |
| `Grades` | `src/ui/SelfGrade.tsx` | `{right, wrong, picked, onPick}`: the two grade buttons of a flashcard, with their labels given | `SelfGrade` (I knew it / Not yet); the Drill's grade line (Had it / Missed) |
| `standingOf`, `isAvailable(cell, levels, extent)`, `availableCount(table, levels, extent)`, `availableText(count, extent)` | `src/data/paradigms/index.ts` | a cell's standing under an extent: `open` (shown, his), `notYet` (shown under Any, not his), `outside` (his, hidden under Solid only), `locked` | the list, the table, Review's `live` (default extent: today's rule) |
| `drillOf`, `startRun`, `revealCell`, `gradeCell`, `markMissWritten`, `scoreOf`, `drillMissed`, `forgetDrill`, `forgetDrills`, `Drill`, `Score` | `src/data/paradigms/drill.ts` | the Drill's state per table while the page lives (replaces `revealed.ts`): the cells asked, each grade, the open cell, the cells kept shown, whether the run's miss was written | the table screen; mw-irpgqi.4's This word view |
| `recordDrillMiss` | `src/data/repositories/reviews.ts` | a miss in a self-drill: the table's row takes a wrong answer and is due now | the Drill's first Missed of a run |
| `ownTable`, `loadLemmaForms`, `ownFormOf`, `referenceText`, `fitsNoTable`, `OwnNote`, `ParadigmWord` | `src/data/paradigms/ownForms.ts`, `src/ParadigmsScreen.tsx` | mw-irpgqi.4: a table laid with a word's own forms (`ParadigmCell.own`, `absent`), the lemma's file fetched on demand, the form's note under its row, and the switch This word \| The pattern | the table screen opened from a word's sheet |
| `Table`, `NeedsNote`, `DrillEnd`, `shownCells`, `shownForms`, `modeHelp`, `MODES` | `src/ParadigmsScreen.tsx` | the table drawn by each cell's standing and the mode (its `grade-row` under the open cell is `Grades` with Had it / Missed; the Learn \| Drill switch is `Chips` over `MODES`, group 'Mode'); what a cell needs, with its Go to buttons; 'N of M' and Drill the missed again; the cells shown and the forms showing; the line under the title | the table screen; mw-irpgqi.4 draws This word with the same `Table` |

## Fill the table, the Drill reversed (mw-fnvjof.17.316)

Every paradigm sheet (the Greek tables and the four Hebrew ones, with or without a word's own forms) is drawn by `ParadigmTable`, so Fill the table is one component and one rule for all of them.
It adds nothing a second time: it reuses `Table`'s cells and `standingOf`, the extent (`useParadigmExtent`, so the filter is the Drill's), `recordDrillMiss` for review, `Chips` (the Mode switch it
replaces while it is on), `NextBar` for the pinned tray, `oneTap` and the Drill's `Start again` rule that a change of the extent ends the run.

| Component | File | Props or shape | Who calls it |
| --- | --- | --- | --- |
| `shownCells` | `src/data/paradigms/fill.ts` | `(table, levels, extent)`: the cells shown, in order, with their standing (it moved here from the screen) | the Drill's blanks, Fill the table's empties, the tutor's forms |
| `Fill`, `startFill`, `placeTile`, `showTheRest`, `fillOf`, `fillScore`, `tileFits`, `slipWritten` | `src/data/paradigms/fill.ts` | the run: cells, forms, the tiles on the tray, the cells placed or shown, the slips; pure and seeded | `ParadigmTable` |
| `FillTray`, `FillEnd`, `fillHelp`, `FillView` | `src/ParadigmsScreen.tsx` | the tiles (tap or drag), the end line with Fill it again, the line under the title, what `Table` needs to draw a blank | `ParadigmTable`, `Table` |

## Duplicates mw-irpgqi.2 removes

- The Weave's Grammar options (`weave.tsx` WEAVE_ROWS.weaveGrammar) and New words at's (`newWords.tsx` NEW_WORDS.pickerGrammar) were two option
  tables beside the registry's two `choice` lists: all four now read `EXTENT_SETTINGS`.
- The level test was written twice: `formPasses` (`formLevel.ts`) and `AVAILABLE` in `src/data/paradigms/index.ts`: both read `withinExtent`.
- `revealed.ts` (the Study mode's revealed cells) goes; `drill.ts` holds the Drill's state, the revealed cells among it.
- The Paradigms screen drew the Needs line in one place and the grade buttons would have been a second pair: `NeedsNote` and `Grades` are each one.
- The segmented chips were drawn by `ChipRow` alone, bound to a setting; `Chips` is the look, so the Learn | Drill switch is not a second copy.

## What mw-irpgqi.3 must reuse

- The tutor entry is `askAboutParadigm` + `paradigmQuestion` + `ParadigmFocus` (`src/services/talk.ts`): widen the focus with the mode, the cell in
  focus and the word, do not add a second request path. The mode is `ParadigmAddress.mode` (`learn` | `drill`); the cell in focus is `drillOf(table).open`
  or the address's `cell`; the word and parse are the address's. `shownForms` in `ParadigmsScreen.tsx` gives the forms showing.
- The button is the screen's `Ask the tutor` (`BUTTON` class) or a `HeaderButton`; the list gets the same.
- The talk's name per table follows the passage-ref pattern of `src/services/talk.ts`.

## What mw-irpgqi.4 must reuse

- The `Table` of `ParadigmsScreen.tsx` with its cell standings (`standingOf`): This word adds a cell's own form or 'not in the NT' as data, not a second table.
- The extent is `useParadigmExtent()` (`src/settings/useExtent.ts`) and `isAvailable(cell, levels, extent)`; Drill on This word asks the cells that have a form and are within the extent.
- The Drill's state is `drill.ts`, keyed by the table's id (add the view to the key, do not keep a second state).
- The toggle This word | The pattern is `Chips`; the address gains a `view` in `paradigmOf` / `paradigmHash`.

## The pure core is learn-kit/table's (mw-g2cslw4.2)

The shape, the standing (`isAvailable`, `standingOf`, `availableCount`, `missingNeeds`, `withinExtent` and the extents), the Drill, Fill the table and the column arithmetic live in the kit's
`learn-kit/table`; `src/data/paradigms/{index,drill,fill,layout}.ts` and `src/data/grammar/extent.ts` re-export or wrap them under the names above, so no caller changed. The kit's cell names
`needs` where a Lampas cell names `ideas`, and its levels map a need to a `Level` where Lampas's map an idea to `{ level }`: `src/data/paradigms/kit.ts` reads each paradigm as a kit table (kept per
paradigm, its cells the paradigm's own again on the way back) and the levels as a view, so the 25 table files keep their `ideas`. What stays in Lampas: the drills kept per table (`drill.ts`), a form's
width by script and the direction of a Hebrew table (`layout.ts`), `availableText` and `EXTENT_LABELS`. `tests/unit/kit-table-core.test.ts` fails if a copy of the moved logic comes back.
