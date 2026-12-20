import { act, fireEvent, screen } from '@testing-library/react-native';

import { useMe } from '@/data';
import { useSaveFlow } from '@/lib/save-flow';

import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import { SaveFlow } from './save-flow';

function Screen() {
  return <SaveFlow />;
}

describe('Save to collection drawer', () => {
  beforeEach(async () => {
    await act(async () => {
      resetMe();
      useMe.setState({
        saved: ['r-cake'],
        folders: [{ id: 'f1', name: 'Weekend', recipes: [] }],
      });
      useSaveFlow.setState({ recipeId: 'r-cake', drawer: true, bar: false });
    });
  });

  it('shows collections as cards you tap to add the recipe to or take it out of', async () => {
    await renderRoutes({ index: Screen });
    const weekend = await screen.findByRole('checkbox', { name: 'Weekend, 0 recipes' });
    expect(weekend).not.toBeChecked();
    expectAccessiblePressables();
    await fireEvent.press(weekend);
    expect(useMe.getState().folders[0].recipes).toEqual(['r-cake']);
    expect(screen.getByRole('checkbox', { name: 'Weekend, 1 recipe' })).toBeChecked();
  });

  it('names a new collection in the same drawer, puts the recipe in it, and can cancel', async () => {
    await renderRoutes({ index: Screen });
    await fireEvent.press(await screen.findByRole('button', { name: 'New collection' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    await fireEvent.press(screen.getByRole('button', { name: 'New collection' }));
    await fireEvent.changeText(screen.getByLabelText('Collection name'), 'Dinners');
    await fireEvent.press(screen.getByRole('button', { name: 'Create' }));
    const dinners = await screen.findByRole('checkbox', { name: 'Dinners, 1 recipe' });
    expect(dinners).toBeChecked();
  });
});
