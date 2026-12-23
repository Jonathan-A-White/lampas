Feature: Every place he opens is recorded, with its heading and how long he stayed
  Lampas History keeps a stop for each place he jumps to (src/history/recorder.ts): a chapter turned from it is a visit of the same stop, and the phone's own Back moves 'here'
  without adding one. Closing a sheet, the Verse view or Settings is no move at all. The chapter is always drawn before anything is written about it.

  Scenario: A place picked and one a talk link opens make two stops, and the phone's Back goes back along them
    Given Lampas is opened on Romans 8
    When he chooses Genesis 1 in the chapter picker
    And a talk link takes him to John 1
    And he goes back with the phone
    Then History holds 2 stops
    And here is Genesis 1

  Scenario: Closing a sheet, the Verse view or Settings with the phone's Back adds no stop
    Given Lampas is opened on Romans 8
    And he chooses Genesis 1 in the chapter picker
    And a talk link takes him to John 1
    When he opens the chapter picker and goes back with the phone
    And he opens the Verse view of verse 2 and goes back with the phone
    And he opens Settings and goes back with the phone
    Then History holds 2 stops
    And here is John 1
    And each stop has 1 visit

  Scenario: Turning through three chapters is one stop with three visits
    Given Lampas is opened on Romans 8
    And he chooses Genesis 1 in the chapter picker
    When he turns to the next chapter twice
    Then History holds 1 stop
    And its visits are of Genesis 1, 2 and 3

  Scenario: A stop carries the heading of its chapter, written after the chapter is drawn
    Given Lampas is opened on Romans 8
    When a talk link takes him to John 1
    Then History holds 1 stop
    And its heading is "The Beginning"
    And nothing was written about John 1 before it was drawn
