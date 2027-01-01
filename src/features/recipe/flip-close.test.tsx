/// <reference types="jest" />
import { act, fireEvent, screen } from '@testing-library/react-native';
import type { VideoPlayer } from 'expo-video';
import { Slot, Stack } from 'expo-router';

import { SAMPLE_RECIPES } from '@/data/sample';
import { useLayers } from '@/lib/recipe-layer';

import { renderRoutes, resetMe } from '../../../test/render';
import { HomeScreen } from '../home';
import { RecipeFeed } from './recipe-feed';
import { RecipeLayers } from './recipe-layer';

/** As on the phone: freed when the view that made it goes, and after that anything you ask of it throws. */
jest.mock('expo-video', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const make = (uri: string | null) => {
    const own = { uri, freed: false, currentTime: 0, playing: false, status: 'readyToPlay' };
    const player = { ...own, duration: 60, bufferedPosition: 60, muted: false, loop: false };
    const does = { play: () => {}, pause: () => {}, replay: () => {}, seekBy: () => {} };
    const check = () => {
      if (own.freed) throw new Error('Unable to find the native shared object');
    };
    return {
      free: () => {
        own.freed = true;
      },
      player: new Proxy(Object.assign(player, does), {
        get: (target, name) => {
          check();
          return Reflect.get(target, name);
        },
        set: (target, name, to) => {
          check();
          return Reflect.set(target, name, to);
        },
      }),
    };
  };
  return {
    useVideoPlayer: (uri: string | null) => {
      const [made] = React.useState(() => make(uri));
      React.useEffect(() => () => void Promise.resolve().then(made.free), [made]);
      return made.player;
    },
    VideoView: ({ player }: { player: VideoPlayer }) => {
      // Handing a freed one to the phone throws too.
      void player.status;
      return null;
    },
  };
});

/** The pager, which only says what the phone's own scroll view does. */
type Says = { onHold: () => void; onLet: () => void; onPage: (i: number) => void };
let mockPager: Says | undefined;
jest.mock('./feed-pager', () => ({
  FeedPager: ({ children, ...says }: Says & { children: React.ReactNode }) => {
    mockPager = says;
    return children;
  },
}));

const routes = {
  _layout: () => (
    <>
      <Stack screenOptions={{ headerShown: false }} />
      <RecipeLayers />
    </>
  ),
  index: HomeScreen,
  'recipe/[id]': RecipeFeed,
  '(tabs)/_layout': () => <Slot />,
};
const layer = () => useLayers.getState().layers.at(-1);
/** A bit at a time: what a timer changes is drawn before the next one. */
const wait = async (ms: number) => {
  for (let t = 0; t < ms; t += 50)
    await act(async () => {
      await jest.advanceTimersByTimeAsync(50);
    });
};
const flip = async (to: number, ms = 350) => {
  await act(async () => mockPager!.onHold());
  await act(async () => mockPager!.onLet());
  await wait(50);
  await act(async () => mockPager!.onPage(to));
  await wait(ms);
};

const media = SAMPLE_RECIPES.map((r) => r.media.uri);
beforeEach(() => {
  jest.useFakeTimers();
  resetMe();
  useLayers.setState({ layers: [] });
  SAMPLE_RECIPES.forEach((r) => (r.media.uri = `file:///${r.id}.mp4`));
});
afterEach(() => {
  jest.useRealTimers();
  SAMPLE_RECIPES.forEach((r, i) => (r.media.uri = media[i]));
});

const openFirst = async () => {
  await renderRoutes(routes, '/');
  await wait(600);
  await fireEvent.press(await screen.findByRole('link', { name: /^Open Pork belly egg biscuit,/ }));
  await wait(1200);
  expect(layer()?.state).toBe('open');
};
const back = async () => {
  await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
  await wait(100);
};

it.each([
  ['on', 0, [1, 2, 3, 4, 5, 6]],
  ['on and back up', 0, [1, 2, 3, 4, 5, 4, 3]],
  // As the owner did: it stood still on the second one, whose page and player are gone by the end.
  ['on from the second', 1, [2, 3, 4, 5, 6]],
])(
  'closes the video you see after flipping %s, before the feed is quiet',
  async (_, stands, pages) => {
    await openFirst();
    if (stands) await flip(stands, 1500);
    for (const page of pages) await flip(page);
    const at = layer()!.at;
    await back();
    const went = layer()?.at;
    await wait(2500);
    expect(layer()).toBeUndefined();
    // Settled on the way: what goes home is the one on screen.
    expect(went).not.toBe(at);
  },
);

it('closes the first one at once', async () => {
  await openFirst();
  await back();
  await wait(1000);
  expect(layer()).toBeUndefined();
});
