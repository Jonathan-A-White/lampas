Feature: Open from the list goes to the passage, and Back comes home to the list as he left it (mw-fnvjof.17.431)
  'Open ›' on the card of a passage in the list of cross-references opens the Reader on that passage, its first verse at the top, as the card does everywhere. Back comes home to the verse he
  left with the list open on the group he was in, and one more Back closes the list (docs/design/cross-references.md 'Go there, and the way back'). While a verse is behind him the first chip
  of the Reader's row is '‹ Ezra 3:11', named 'Back to Ezra 3:11': a tap is the same step back, however far he has read on since, and never a new entry. The scroll he left is proven at
  390x844 by tests/e2e/cross-references-back.spec.ts.

  Scenario: Open goes to the passage with the chip back, and Back comes home to the list, then closes it
    Given Lampas is opened on Ezra 3 in English with Cross-references On
    When he taps the letter "b" of verse 11
    And he opens "Ps 106:1" from its card
    Then the Reader shows Psalm 106 with verse 1 at the top and no sheet
    And the first chip of the row reads "‹ Ezra 3:11", named "Back to Ezra 3:11"
    When he goes back
    Then the Reader shows "Ezra 3" with the dialog "Cross-references for Ezra 3:11" open on group "b"
    And there is no chip "Back to Ezra 3:11"
    When he goes back again
    Then no sheet is open and the Reader still shows Ezra 3

  Scenario: A tap on the chip does what Back does
    Given Lampas is opened on Ezra 3 in English with Cross-references On
    When he taps the letter "b" of verse 11
    And he opens "Ps 106:1" from its card
    Then the first chip of the row reads "‹ Ezra 3:11", named "Back to Ezra 3:11"
    When he taps the chip "Back to Ezra 3:11"
    Then the Reader shows "Ezra 3" with the dialog "Cross-references for Ezra 3:11" open on group "b"
    And there is no chip "Back to Ezra 3:11"
    When he goes back
    Then no sheet is open and the Reader still shows Ezra 3

  Scenario: The chip stays as he reads on, and one tap comes home over the chapters read since
    Given Lampas is opened on Ezra 3 in English with Cross-references On
    When he taps the letter "b" of verse 11
    And he opens "Ps 106:1" from its card
    And he goes on to the next chapter
    Then the Reader shows Psalms 107
    And the first chip of the row reads "‹ Ezra 3:11", named "Back to Ezra 3:11"
    When he taps the chip "Back to Ezra 3:11"
    Then the Reader shows "Ezra 3" with the dialog "Cross-references for Ezra 3:11" open on group "b"

  Scenario: A chain unwinds one place at a time
    Given Lampas is opened on Ezra 3 in English with Cross-references On
    When he taps the letter "b" of verse 11
    And he opens "Ps 106:1" from its card
    And he taps the letter "a" of verse 1
    And he opens the first passage of group "a" from its card
    Then the first chip of the row reads "‹ Psalms 106:1", named "Back to Psalms 106:1"
    When he taps the chip "Back to Psalms 106:1"
    Then the Reader shows "Psalms 106" with the dialog "Cross-references for Psalms 106:1" open on group "a"
    When he taps the next chip "Back to Ezra 3:11"
    Then he is home on "Ezra 3" with the dialog "Cross-references for Ezra 3:11" open on group "b"
    And there is no chip "Back to Ezra 3:11"

  Scenario: The keyboard and TalkBack have the same step among the Reader's controls
    Given Lampas is opened on Ezra 3 in English with Cross-references On
    When he taps the letter "b" of verse 11
    And he opens "Ps 106:1" from its card
    Then the Reading controls have the button "Back to Ezra 3:11"
    When he presses the button "Back to Ezra 3:11" of the Reading controls
    Then the Reader shows "Ezra 3" with the dialog "Cross-references for Ezra 3:11" open on group "b"
