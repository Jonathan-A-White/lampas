Feature: The list of cross-references a letter opens (mw-fnvjof.17.430)
  A tap on a letter opens a sheet with all the verse's groups, the tapped one open: its phrase, then its passages as chips (docs/design/cross-references.md 'The list', 'The
  peek', 'Too many'). A chip opens the reference card every reference in Lampas opens. The Verse view's Tools line has a door to the same list. How PeekList works is proven by
  tests/unit/kit-peek-list.test.tsx, how a chip is printed by tests/unit/xrefs-print.test.ts, the layout by tests/e2e/cross-references-list.spec.ts.

  Scenario: A tap on the letter b opens the list with that group open
    Given Lampas is opened on Ezra 3 with Cross-references On
    When he taps the letter "b" of verse 11
    Then a dialog "Cross-references for Ezra 3:11" is open, headed "Ezra 3:11"
    And the group "b" is open and its phrase reads "He is good; for His loving devotion to Israel endures forever"
    And the chips are "1 Chr 16:34, 1 Chr 16:41, 2 Chr 7:3, Ps 103:17, Ps 106:1, Ps 107:1, Ps 135:3, Ps 136:1-26, Ps 145:1-11, Jer 33:11, Luke 1:50"
    And the groups "a", "c" and "d" are closed, showing 5, 8 and 2
    And the sheet's foot reads "Treasury of Scripture Knowledge · CrossReferences.org"

  Scenario: A tap on another group opens it, closes the open one, and the filled letter follows
    Given Lampas is opened on Ezra 3 with Cross-references On
    When he taps the letter "b" of verse 11
    And he taps the group "a"
    Then the group "a" is open and the group "b" is closed
    And the letter "a" of verse 11 is filled and the letter "b" is not

  Scenario: A group over 12 shows 12 chips and a fold
    Given Lampas is opened on Genesis 1 with Cross-references On
    When he taps the letter "b" of verse 1
    Then 12 chips are shown, then the button "+ 44 more"
    When he taps the button "+ 44 more"
    Then 56 chips are shown and no fold

  Scenario: With Verse numbers at Jewish a chip is numbered as the Reader numbers
    Given Lampas is opened on Ezra 3 with Cross-references On and Verse numbers Jewish
    When he taps the letter "c" of verse 11
    Then the chips are "Josh 6:5, Josh 6:10, Josh 6:16, Ps 47:2, Ps 47:6, Isa 12:6, Isa 44:23, Zech 9:9"

  Scenario: A chip opens the reference card, and Back closes the card first and then the list
    Given Lampas is opened on Ezra 3 with Cross-references On
    When he taps the letter "b" of verse 11
    And he taps the chip "Ps 106:1"
    Then the reference card "Psalm 106:1" is open with its words and "Open ›"
    When he presses Back
    Then the reference card is gone and the list is still open
    When he presses Back again
    Then the list is closed and no letter is filled

  Scenario: Close closes the list and the letter is no longer filled
    Given Lampas is opened on Ezra 3 with Cross-references On
    When he taps the letter "b" of verse 11
    And he taps "Close" on the list
    Then the list is closed and no letter is filled

  Scenario: The Verse view's Tools line opens the same list, with the first group open
    Given Lampas is opened on Ezra 3 with Cross-references On
    When he taps the number of verse 11
    Then the Tools line has the door "References · 26"
    When he taps the door "References · 26"
    Then a dialog "Cross-references for Ezra 3:11" is open, headed "Ezra 3:11"
    And the group "a" is open and its phrase reads "sang responsively"

  Scenario: The door is there while the chip is unpressed
    Given Lampas is opened on Ezra 3 with Cross-references On and the letters hidden
    When he taps the number of verse 11
    Then the Tools line has the door "References · 26"
    When he taps the door "References · 26"
    Then a dialog "Cross-references for Ezra 3:11" is open, headed "Ezra 3:11"
    And the group "a" is open and its phrase reads "sang responsively"

  Scenario: With the setting Off the Tools line has no such door
    Given Lampas is opened on Ezra 3 with Cross-references Off
    When he taps the number of verse 11
    Then the Tools line has no door to the references
