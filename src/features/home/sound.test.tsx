/// <reference types="jest" />

import { act, fireEvent, screen } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { FlatList, Text } from 'react-native';

import { SAMPLE_RECIPES } from '@/data/sample';
import { useSound } from '@/lib/sound';

import { renderRoutes, resetMe } from '../../../test/render';
import { HomeScreen } from './home-screen';
import { mostlyCovered, mostShown } from './most-shown';

type Player = { link: string; muted: boolean };
const mockPlayers: Player[] = [];
jest.requireMock<{ useReducedMotion?: () => boolean }>('react-native-reanimated').useReducedMotion =
  () => true;
jest.mock('expo-video', () => ({
  VideoView: () => null,
  useVideoPlayer: (link: string, setup: (p: unknown) => void) =>
    jest.requireActual<typeof import('react')>('react').useState(() => {
      const player = {
        ...{ link, muted: false, playing: false, currentTime: 0 },
        ...{ play: () => {}, pause: () => {}, addListener: () => ({ remove: () => {} }) },
      };
      setup(player);
      mockPlayers.push(player);
      return player;
    })[0],
}));

const loud = () => mockPlayers.filter((p) => !p.muted).map((p) => p.link);

it('picks the video that shows most', () => {
  const videos = [
    { id: 'a', top: 200, height: 500 },
    { id: 'b', top: 900, height: 500 },
  ];
  expect(mostShown(videos, 0, 800)).toBe('a');
  expect(mostShown(videos, 450, 800)).toBe('b');
  expect(mostShown([], 0, 800)).toBeNull();
});

it('leaves out the card that is mostly under the bar', () => {
  const cards = [
    { id: 'a', top: 0, height: 500 },
    { id: 'b', top: 500, height: 500 },
  ];
  expect(mostlyCovered(cards, 240)).toBeNull();
  expect(mostlyCovered(cards, 260)).toBe('a');
  expect(mostlyCovered(cards, 500)).toBeNull();
  expect(mostlyCovered(cards, 760)).toBe('b');
});

it('turns the player on itself, one card only, and only while Home is in front', async () => {
  resetMe();
  const lists = jest.spyOn(FlatList.prototype as unknown as { render: () => void }, 'render');
  const was = SAMPLE_RECIPES.map((r) => r.media.uri);
  SAMPLE_RECIPES.forEach((r) => (r.media.uri = `file:///${r.id}.mp4`));
  await renderRoutes(
    { _layout: () => <Stack />, index: HomeScreen, calendar: () => <Text>Calendar</Text> },
    '/',
  );
  const names = await screen.findAllByRole('button', { name: 'Turn sound on' });
  const [first, second] = mockPlayers;
  expect(loud()).toEqual([]);
  const seen = (...ids: string[]) =>
    act(async () => {
      const item = (id: string) => SAMPLE_RECIPES.find((r) => id.includes(r.id));
      // A list in Jest has no height to work out by itself what shows.
      const list = lists.mock.contexts[0] as unknown as FlatList;
      list.props.onViewableItemsChanged!({
        viewableItems: ids.map((id) => ({ item: item(id) })),
        changed: [],
      } as never);
    });
  await seen(first.link, second.link);
  expect(loud()).toEqual([]);
  await fireEvent.press(names[0]);
  expect(loud()).toEqual([first.link]);
  await seen(second.link);
  expect(loud()).toEqual([second.link]);
  await act(async () => router.push('/calendar' as never));
  await screen.findByText('Calendar');
  expect(loud()).toEqual([]);
  await act(async () => router.back());
  expect(loud()).toEqual([second.link]);
  await fireEvent.press(screen.getAllByRole('button', { name: 'Turn sound off' })[0]);
  expect(loud()).toEqual([]);
  useSound.setState({ browsing: true });
  SAMPLE_RECIPES.forEach((r, i) => (r.media.uri = was[i]));
});
