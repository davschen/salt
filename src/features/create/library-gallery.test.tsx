/// <reference types="jest" />

import { fireEvent, render as rtlRender, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LibraryGallery } from './camera-roll-screen';
import type { LibraryAccess, LibraryVideo } from './use-video-library';

jest.mock('expo-media-library', () => ({}));

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};
const render = (ui: ReactElement) =>
  rtlRender(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);

const library = (access: LibraryAccess, videos: LibraryVideo[] = []) => ({
  access,
  videos,
  manage: jest.fn(async () => undefined),
  openSettings: jest.fn(),
});

const video = (id: string, duration: number): LibraryVideo => ({
  id,
  duration,
  thumb: `ph://${id}`,
});

describe('LibraryGallery', () => {
  it('shows nothing while the system asks for access', async () => {
    await render(
      <LibraryGallery library={library('asking')} onPick={jest.fn()} onChooseOne={jest.fn()} />,
    );
    expect(screen.queryByText(/./)).toBeNull();
  });

  it('without access, offers Settings or one video through the picker', async () => {
    const lib = library('denied');
    const chooseOne = jest.fn();
    await render(<LibraryGallery library={lib} onPick={jest.fn()} onChooseOne={chooseOne} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Open Settings' }));
    expect(lib.openSettings).toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Choose a video' }));
    expect(chooseOne).toHaveBeenCalled();
  });

  it('starts the grid with a plus that opens the system picker', async () => {
    const chooseOne = jest.fn();
    await render(
      <LibraryGallery
        library={library('all', [video('a', 65)])}
        onPick={jest.fn()}
        onChooseOne={chooseOne}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Browse all videos' }));
    expect(chooseOne).toHaveBeenCalled();
  });

  it('with limited access shows only the picked videos and a Manage button', async () => {
    const lib = library('limited', [video('a', 65), video('b', 7)]);
    const pick = jest.fn();
    await render(<LibraryGallery library={lib} onPick={pick} onChooseOne={jest.fn()} />);
    expect(screen.getByText('Salt can see only the videos you picked.')).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: /^Video, / })).toHaveLength(2);
    await fireEvent.press(screen.getByRole('button', { name: 'Video, 1:05' }));
    expect(pick).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Manage' }));
    expect(lib.manage).toHaveBeenCalled();
  });

  it('with limited access and nothing picked, says how to pick', async () => {
    await render(
      <LibraryGallery library={library('limited')} onPick={jest.fn()} onChooseOne={jest.fn()} />,
    );
    expect(screen.getByText('No videos picked yet. Tap Manage to choose some.')).toBeOnTheScreen();
  });

  it('with full access shows Recents', async () => {
    await render(
      <LibraryGallery
        library={library('all', [video('a', 30)])}
        onPick={jest.fn()}
        onChooseOne={jest.fn()}
      />,
    );
    expect(screen.getByText('Recents')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Manage' })).toBeNull();
  });
});
