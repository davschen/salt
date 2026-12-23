/// <reference types="jest" />

import { act, fireEvent, screen } from '@testing-library/react-native';

import { useMe } from '@/data';

import { renderRoutes, resetMe } from '../../../test/render';
import { EditProfileSheet } from './edit-profile-sheet';

function renderSheet(onClose: () => void) {
  return renderRoutes({
    index: () => <EditProfileSheet open onClose={onClose} bio="Old bio" />,
  });
}

beforeEach(resetMe);

describe('Edit profile sheet', () => {
  it('starts with your current name and bio', async () => {
    await act(() => {
      useMe.setState({ name: 'Dana' });
    });
    await renderSheet(jest.fn());
    expect(await screen.findByLabelText('Name')).toHaveDisplayValue('Dana');
    expect(screen.getByLabelText('Bio')).toHaveDisplayValue('Old bio');
  });

  it('asks for a name instead of saving an empty one', async () => {
    const onClose = jest.fn();
    await renderSheet(onClose);
    await fireEvent.changeText(await screen.findByLabelText('Name'), '');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Add your name first')).toBeOnTheScreen();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('saves your name and bio and closes once', async () => {
    const onClose = jest.fn();
    await renderSheet(onClose);
    await fireEvent.changeText(await screen.findByLabelText('Name'), 'Dana');
    await fireEvent.changeText(screen.getByLabelText('Bio'), 'New bio');
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    });
    expect(useMe.getState().name).toBe('Dana');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('cuts names longer than 60 characters to 60', async () => {
    const onClose = jest.fn();
    await renderSheet(onClose);
    const longName = 'N'.repeat(70);
    await fireEvent.changeText(await screen.findByLabelText('Name'), longName);
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    });
    expect(useMe.getState().name).toBe(longName.slice(0, 60));
    expect(useMe.getState().name).toHaveLength(60);
  });
});
