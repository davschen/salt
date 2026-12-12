/// <reference types="jest" />

import { act, fireEvent, screen } from '@testing-library/react-native';

import { useMe } from '@/data';

import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import { SavesScreen } from './saves-screen';

beforeEach(resetMe);

describe('Saves', () => {
  it('shows the empty state with a way back to recipes', async () => {
    await renderRoutes({ index: SavesScreen });
    expect(await screen.findByText('Nothing saved yet')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Browse recipes' })).toBeOnTheScreen();
  });

  it('lists saved recipes as labelled buttons that open the recipe', async () => {
    useMe.setState({ saved: ['r-gnocchi'] });
    await renderRoutes({ index: SavesScreen, 'recipe/[id]': () => null });
    const tile = await screen.findByRole('button', { name: 'Brown butter gnocchi' });
    expect(screen.getByText('1 recipe')).toBeOnTheScreen();
    await fireEvent.press(tile);
    expect(screen).toHavePathname('/recipe/r-gnocchi');
  });
});

describe('Saves accessibility', () => {
  it('labels every pressable, empty and filled', async () => {
    await renderRoutes({ index: SavesScreen });
    await screen.findByText('Nothing saved yet');
    expectAccessiblePressables();
    await act(() => useMe.setState({ saved: ['r-gnocchi', 'r-cake'] }));
    await screen.findByRole('button', { name: 'Olive oil cake' });
    expectAccessiblePressables();
  });
});
