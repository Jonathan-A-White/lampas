Feature: A tap on a letter opens the list of a verse's cross-references (mw-fnvjof.17.430)
  A tap on a letter of cross-references opens a sheet from the bottom with all the verse's groups (docs/design/cross-references.md 'The list'): the tapped one open, its phrase in full and its
  passages as chips in the source's order, the others one line each with their count. A chip is a passage, in the source's short book names and the Reader's numbering, and a tap on it opens
  the reference card every reference in Lampas opens. Back closes the card and leaves the sheet; Back again closes the sheet. The Verse view's Tools line has 'References · N' while the setting
  is On, which opens the same sheet. The sheet's layout at 390x844 is proven by tests/e2e/cross-references-list.spec.ts.

  Scenario: A tap on the letter b of Ezra 3:11 opens its group, with the chips in the source's order
    Given Lampas is opened on Ezra 3 in English with Cross-references On
    When he taps the letter "b" of verse 11
    Then the dialog "Cross-references for Ezra 3:11" is headed "Ezra 3:11"
    And group "b" is open with its phrase "He is good; for His loving devotion to Israel endures forever"
    And the chips of group "b" are "1 Chr 16:34, 1 Chr 16:41, 2 Chr 7:3, Ps 103:17, Ps 106:1, Ps 107:1, Ps 135:3, Ps 136:1-26, Ps 145:1-11, Jer 33:11, Luke 1:50"
    And the groups "a, c, d" are closed, showing "5, 8, 2"
    And the sheet's foot reads "Treasury of Scripture Knowledge · CrossReferences.org"

  Scenario: A tap on another group opens it and closes the one that was open
    Given Lampas is opened on Ezra 3 in English with Cross-references On
    When he taps the letter "b" of verse 11
    And he taps the group "a" of the sheet
    Then group "a" is open with its phrase "sang responsively"
    And group "b" is closed
    And the letter "a" of verse 11 is filled and the phrase marked is "sang responsively"

  Scenario: A group of more than 12 shows 12 and ends with a button that shows the rest in place
    Given Lampas is opened on Genesis 1 in English with Cross-references On
    When he taps the letter "b" of verse 1
    Then the dialog "Cross-references for Genesis 1:1" is headed "Genesis 1:1"
    And group "b" is open with 12 chips and the button "+ 44 more"
    When he taps the button "+ 44 more"
    Then group "b" is open with 56 chips and no button "+ 44 more"

  Scenario: With Verse numbers Jewish a chip is numbered as the Reader numbers that verse
    Given Lampas is opened on Acts 2 in English with Cross-references On and Verse numbers Jewish
    When he taps the letter "a" of verse 16
    Then the chips of group "a" are "Joel 3:1-5"
    And the chip "Joel 3:1-5" opens a card headed "Joel 2:28-32"

  Scenario: A tap on a chip opens the reference card, Back closes it and leaves the sheet, Back again closes the sheet
    Given Lampas is opened on Ezra 3 in English with Cross-references On
    When he taps the letter "b" of verse 11
    And he taps the chip "Ps 106:1"
    Then the reference card is headed "Psalm 106:1" with its words and the button "Open ›"
    When he goes back
    Then no reference card is showing and the sheet "Cross-references for Ezra 3:11" is still open
    And the letter "b" of verse 11 is filled
    When he goes back again
    Then no sheet is open and the letter "b" of verse 11 is not filled

  Scenario: Close closes the sheet and the letter is no longer filled
    Given Lampas is opened on Ezra 3 in English with Cross-references On
    When he taps the letter "b" of verse 11
    And he closes the sheet
    Then no sheet is open and the letter "b" of verse 11 is not filled

  Scenario: The Verse view's Tools line has References, which opens the same sheet with the first group open, also with the chip unpressed
    Given Lampas is opened on Ezra 3 in English with Cross-references On
    When he hides the letters with the chip "Cross-references"
    And he taps the number of verse 11
    Then the Tools line has the door "References · 26"
    When he taps the door "References · 26"
    Then the dialog "Cross-references for Ezra 3:11" is headed "Ezra 3:11"
    And group "a" is open with its phrase "sang responsively"
    And the groups "b, c, d" are closed, showing "11, 8, 2"

  Scenario: With Cross-references Off the Tools line has no such door
    Given Lampas is opened on Ezra 3 in English with Cross-references Off
    When he taps the number of verse 11
    Then the Tools line has no door "References"
