Feature: A server that stays silent does not leave Lampas waiting for ever

  The waits are pwa-kit's and bsv-kit's own (mw-f55d4hx): each one here ends by itself.

  Scenario: Check for updates gives up on a server that never answers
    Given What's new is open and the server never answers
    When he taps "Check for updates" and 10 seconds pass
    Then "Couldn't check" stands beside "Check for updates"
    And "Check for updates" can be tapped again

  Scenario: The Licence page gives up on a chain that never answers
    Given the chain never answers
    When the Licence page has been open for 30 seconds
    Then it says "Can’t reach the chain to check. Check the connection, then tap Check again."

  Scenario: A newer build is offered when its changelog never answers
    Given a newer build is waiting and the server never answers for its changelog
    When 10 seconds pass
    Then the update banner reads "Update ready, tap to reload"

  Scenario: A sign-in code that never finishes arriving ends the request
    Given the backend begins its sign-in code and never finishes it
    When a signed request has waited 30 seconds
    Then it has ended with a timeout, and nothing was sent
