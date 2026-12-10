@uc-copy @greek
Feature: Drag to copy
  A hold on a verse number copies the verse and draws the row (features/copy-hold.feature). Without lifting, his finger may then be dragged up or down: the held verse is one end of a range and the
  verse under his finger the other, either way round. While his finger is down the range is marked in the text and named in a label; when he lets go it is copied and the row says so. The held range
  stays marked in the text for as long as the row is up. For a hand that cannot drag, a tap on another verse's number while the row is up makes that verse the other end.
  (mw-fnvjof.17.418, docs/design/drag-to-copy.md. Romans 8 stands for the fixture: verse 13 is in the paragraph 12-14 and the pericope 12-17. What needs a real screen, the page scrolling under a
  finger at the edge and the next chapter drawn on under the last verse, is proven at a phone's size in tests/e2e/copy-drag.spec.ts.)

  Scenario: The held verse is marked in the text while the row is up
    Given Lampas is opened on Romans 8 in Paragraph layout
    When he holds the number of verse 13
    Then the row says "Copied Romans 8:13"
    And the verses marked in the text are 13 to 13

  Scenario: An end of the row moves the mark with the copy
    Given Lampas is opened on Romans 8 in Paragraph layout
    When he holds the number of verse 13
    And he taps "Pericope" on the row
    Then the row says "Copied Romans 8:13-17"
    And the verses marked in the text are 13 to 17

  Scenario: A drag down from the held verse names and marks the range while his finger is down
    Given Lampas is opened on Romans 8 in Paragraph layout
    When he holds the number of verse 13 and, without lifting, drags to verse 15
    Then the label of the drag reads "Romans 8:13-15"
    And the verses marked in the text are 13 to 15
    And the row is not drawn while he drags

  Scenario: Letting go copies the range and the row says so
    Given Lampas is opened on Romans 8 in Paragraph layout
    When he holds the number of verse 13 and, without lifting, drags to verse 15
    And he lets go
    Then the phone's clipboard holds the line "— Romans 8:13-15 (MSB)"
    And the phone's clipboard holds the passage text numbered "13 ", "14 " and "15 "
    And the row says "Copied Romans 8:13-15"
    And the row marks no end
    And the verses marked in the text are 13 to 15
    And the label of the drag is gone
    And the Verse view is not open

  Scenario: A drag up copies the range that ends at the held verse
    Given Lampas is opened on Romans 8 in Paragraph layout
    When he holds the number of verse 13 and, without lifting, drags to verse 10
    And he lets go
    Then the phone's clipboard holds the line "— Romans 8:10-13 (MSB)"
    And the row says "Copied Romans 8:10-13"
    And the verses marked in the text are 10 to 13

  Scenario: A drag that comes back to the held verse copies the verse alone
    Given Lampas is opened on Romans 8 in Paragraph layout
    When he holds the number of verse 13 and, without lifting, drags to verse 15
    And he drags on to verse 13
    And he lets go
    Then the phone's clipboard holds the line "— Romans 8:13 (MSB)"
    And the row says "Copied Romans 8:13"

  Scenario: An end of the row after a drag copies from the held verse again
    Given Lampas is opened on Romans 8 in Paragraph layout
    When he holds the number of verse 13 and, without lifting, drags to verse 10
    And he lets go
    And he taps "Paragraph" on the row
    Then the phone's clipboard holds the line "— Romans 8:13-14 (MSB)"
    And the row says "Copied Romans 8:13-14"

  Scenario: Without dragging, a tap on a later verse's number while the row is up copies as far as that verse
    Given Lampas is opened on Romans 8 in Paragraph layout
    When he holds the number of verse 13
    And he taps the number of verse 16
    Then the phone's clipboard holds the line "— Romans 8:13-16 (MSB)"
    And the row says "Copied Romans 8:13-16"
    And the verses marked in the text are 13 to 16
    And the Verse view is not open

  Scenario: Without dragging, a tap on an earlier verse's number copies from that verse to the held one
    Given Lampas is opened on Romans 8 in Paragraph layout
    When he holds the number of verse 13
    And he taps the number of verse 11
    Then the phone's clipboard holds the line "— Romans 8:11-13 (MSB)"
    And the row says "Copied Romans 8:11-13"

  Scenario: With no row up a tap on a verse number opens the Verse view, as before
    Given Lampas is opened on Romans 8 in Paragraph layout
    When he taps the number of verse 16
    Then the Verse view is open
    And nothing was copied

  Scenario: The mark goes with the row
    Given Lampas is opened on Romans 8 in Paragraph layout
    When he holds the number of verse 13
    And the row is closed by the question mark
    Then no verse is marked in the text
