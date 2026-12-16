Feature: Cross-references in Settings, and the Refs chip in the Reader's row (mw-fnvjof.17.428)
  Settings > Reading > Cross-references says whether Lampas has small letters where other passages bear on a phrase at all: Off (as it starts) or On. While it is On the Reader's
  row of chips has a chip after the variants chip, a small raised a and 'Refs' (named 'Refs, cross-references'), pressed while the letters are shown. A tap hides the letters or shows them
  again and is kept; turning the setting On in Settings always shows them. A hold on the chip opens Settings at the section. The chip is hidden with the other chips while a chapter is
  read aloud. This story draws no letter. The tutor's table and Help are proven by tests/unit/tutor-knows.test.ts and tests/unit/help.test.tsx; the layout by tests/e2e/cross-references-chip.spec.ts.

  Scenario: A fresh phone has the row at Off and no chip
    Given a fresh phone with Settings open at Reading
    Then Settings has the section "Cross-references" with the row "Cross-references" at "Off"
    And the row says "Small letters where other passages bear on a phrase."
    When he opens the Reader at Revelation 3
    Then the chips row has no button named "Refs, cross-references"

  Scenario: Choosing On puts the chip in the row after the variants chip, pressed
    Given a fresh phone with Settings open at Reading
    When he chooses "On" in the group "Cross-references"
    And he opens the Reader at Revelation 3
    Then the chips row has the chip "Refs, cross-references" after the variants chip, pressed

  Scenario: A tap unpresses the chip, it stays so when the App is made again, and a second tap presses it
    Given Lampas is opened on Revelation 3 with Cross-references On
    When he taps the chip "Refs, cross-references"
    Then the chip "Refs, cross-references" is not pressed
    When the App is made again
    Then the chip "Refs, cross-references" is still not pressed
    When he taps the chip "Refs, cross-references" a second time
    Then the chip "Refs, cross-references" is pressed

  Scenario: Off and On in Settings show the letters again
    Given Lampas is opened on Revelation 3 with Cross-references On
    When he taps the chip "Refs, cross-references"
    And he opens Settings at Reading
    And he chooses "Off" in the group "Cross-references"
    And he then chooses "On" in the group "Cross-references"
    And he opens the Reader at Revelation 3
    Then the chip "Refs, cross-references" is pressed

  Scenario: A hold on the chip opens Settings at the section
    Given Lampas is opened on Revelation 3 with Cross-references On
    When he holds the chip "Refs, cross-references"
    Then Settings is open at the section "Cross-references"

  Scenario: While a chapter is read aloud the chip is not drawn
    Given Lampas is opened on Revelation 3 with Cross-references On
    When he taps Read from the top
    Then the chips row has no button named "Refs, cross-references"
    When he taps Stop
    Then the chip "Refs, cross-references" is pressed
