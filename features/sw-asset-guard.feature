Feature: A request the network never answers does not hold a new version back
  The service worker fetches a script or stylesheet it has no fit copy of. A new version waits for
  the old worker to finish, so that fetch is given up when no answer begins within 30 seconds, and
  so is a fetch of a chapter.

  Scenario: mw-mr4xgrw.121: a request for a stylesheet the network never begins to answer is given up after 30 seconds
    Given the phone's precache holds no stylesheet and the network never answers
    When the page asks for the stylesheet and 30 seconds pass
    Then the request has failed

  Scenario: mw-mr4xgrw.121: activating is not held by a stylesheet the network never begins to answer
    Given the phone's precache holds a stylesheet that is really the app page and the network never answers
    When the worker activates and 30 seconds pass
    Then the worker has finished activating

  Scenario: mw-mr4xgrw.129: a changed chapter the network never begins to send is read from the phone's older copy
    Given the phone holds an older copy of a chapter and the network never answers
    When the page asks for the chapter and 30 seconds pass
    Then the older copy is read
