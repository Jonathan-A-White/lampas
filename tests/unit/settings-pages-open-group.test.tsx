// tests/unit/settings-pages-open-group.test.tsx — openSettingsGroup (tests/support/settings-pages.ts) waits for the group's button to be listed and asks only within the Settings
// screen (mw-ar5k42b.62, folding mw-ar5k42b.53 and mw-u2w5klk.349.194): the Settings home's list can still be the one of the choice before when a step asks, and another screen
// may draw a heading of the same title.
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect, useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { openSettingsGroup } from '../support/settings-pages';

afterEach(cleanup);

/** The shape of the Settings home: a header with the title, then a main with the list of groups; tapping a button opens the group's page (a heading of its title). */
function FakeSettings({ listed, release }: { listed: string[]; release: Promise<string> }) {
  const [groups, setGroups] = useState(listed);
  const [page, setPage] = useState<string | null>(null);
  useEffect(() => void release.then((late) => setGroups((now) => [...now, late])), [release]);
  return (
    <div data-screen="settings">
      <header>
        <h1>{page ?? 'Settings'}</h1>
      </header>
      <main>
        {page ? (
          <div data-settings-group="greek" />
        ) : (
          <ul aria-label="Settings groups">
            {groups.map((g) => (
              <li key={g}>
                <button type="button" onClick={() => setPage(g)}>
                  {g}
                  <span>a hint</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}

describe('openSettingsGroup', () => {
  it('waits for a group that the home lists only after the tap that brought it', async () => {
    let listLate: (title: string) => void = () => undefined;
    const release = new Promise<string>((resolve) => (listLate = resolve));
    render(<FakeSettings listed={['Listening']} release={release} />);
    const opening = openSettingsGroup(userEvent.setup(), 'greek');
    // the home's list is drawn without the group; the group is listed a moment later
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50)); // a real-time wait: the helper's first look at the list comes before the late listing
    });
    await act(async () => listLate('Learning'));
    await opening;
    expect(screen.getByRole('heading', { level: 1, name: 'Learning' })).toBeTruthy();
  });

  it('finds the title of the group page within the Settings screen, not another screen that draws the same heading', async () => {
    render(
      <>
        <section>
          <h1>Learning</h1>
        </section>
        <FakeSettings listed={['Learning']} release={new Promise<string>(() => undefined)} />
      </>,
    );
    await openSettingsGroup(userEvent.setup(), 'greek');
    expect(document.querySelector('[data-settings-group="greek"]')).not.toBeNull();
  });
});
