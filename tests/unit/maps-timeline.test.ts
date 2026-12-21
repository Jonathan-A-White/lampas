// No Timeline door beside a chapter's maps (mw-fnvjof.17.518): Lampas has its own timeline (the Reader's dock), so a map's sheet no longer links to Bible Mapper's TimeGlider
// nor credits it. The map's own Bible Mapper links (the site, About this map, Full size, All maps for ...) stay.
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { mapsFor } from '../../src/maps';
import { MapBody } from '../../src/maps/MapView';
import { bibleMapper, loadBibleMapper } from '../../src/maps/sources/biblemapper';

beforeAll(async () => {
  await loadBibleMapper();
});
afterEach(cleanup);

describe('no Bible Mapper timeline link on a map', () => {
  it('the source has no timeline address and no timeline credit', () => {
    expect(bibleMapper).not.toHaveProperty('timelineUrl');
    expect(bibleMapper).not.toHaveProperty('timelineCredit');
  });

  it('a dated map (Genesis 14) shows its own links and no timeline link or credit', async () => {
    const [card] = await mapsFor({ book: 'gen', chapter: 14 });
    const { container } = render(createElement(MapBody, { card, mapRef: { book: 'gen', chapter: 14 } }));
    expect(screen.getByRole('link', { name: 'About this map' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Full size' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'All maps for Genesis 14 at Bible Mapper' })).toBeInTheDocument();
    expect(container.querySelector('[data-map-credit]')).not.toBeNull();
    expect(screen.queryByRole('link', { name: /^Timeline at/ })).toBeNull();
    expect(container.querySelector('[data-map-timeline-credit]')).toBeNull();
    expect(screen.queryByText(/Timeline by/)).toBeNull();
  });

  it('an undated chapter (Genesis 4) is the same', async () => {
    const [card] = await mapsFor({ book: 'gen', chapter: 4 });
    render(createElement(MapBody, { card, mapRef: { book: 'gen', chapter: 4 } }));
    expect(screen.getByRole('link', { name: 'All maps for Genesis 4 at Bible Mapper' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Timeline at/ })).toBeNull();
  });
});
