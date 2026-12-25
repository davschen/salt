import { act, renderHook } from '@testing-library/react-native';
import { useEventListener } from 'expo';
import type { VideoPlayer } from 'expo-video';

import { usePlayer } from './players';
import { useClip } from './use-clip';

jest.mock('@/data', () => ({ logEvent: jest.fn() }));
jest.mock('expo', () => ({ useEventListener: jest.fn() }));
jest.mock('./players', () => ({
  ...jest.requireActual('./players'),
  usePlayer: jest.fn(() => jest.requireMock('expo-video').createVideoPlayer()),
}));

const cardPlayer = () =>
  ({
    play: jest.fn(),
    pause: jest.fn(),
    seekBy: jest.fn(),
    currentTime: 7,
    playing: true,
    muted: true,
    loop: true,
    timeUpdateEventInterval: 0,
  }) as unknown as VideoPlayer;

describe('useClip borrowing a feed card player', () => {
  it('plays through the card player, already at its time, then gives it back as it was', async () => {
    const card = cardPlayer();
    const { result, unmount } = await renderHook(() =>
      useClip({ uri: 'https://v/x.m3u8', duration: 30 }, { autoplay: true, borrow: card }),
    );
    expect(result.current.player).toBe(card);
    expect(result.current.time).toBe(7);
    expect(result.current.playing).toBe(true);
    expect(card.muted).toBe(false);
    expect(card.loop).toBe(false);
    await unmount();
    expect(card.muted).toBe(true);
    expect(card.loop).toBe(true);
    expect(card.play).toHaveBeenCalled();
  });
});

describe('useClip with a number of plays', () => {
  it('stops at the first frame of its range, and plays as many more when you tap', async () => {
    jest.useFakeTimers();
    const { result } = await renderHook(() =>
      useClip({ duration: 10 }, { autoplay: true, range: [2, 3], plays: 2 }),
    );
    // One tick at a time, as the app renders them.
    const run = async (ticks: number) => {
      for (let i = 0; i < ticks; i++) await act(async () => jest.advanceTimersByTime(100));
    };
    await run(15);
    expect(result.current.paused).toBe(false);
    await run(10);
    expect(result.current).toMatchObject({ paused: true, playing: false, time: 2 });
    await act(async () => result.current.toggle());
    await run(15);
    expect(result.current.playing).toBe(true);
    await run(10);
    expect(result.current.paused).toBe(true);
    jest.useRealTimers();
  });
});

describe('useClip at the end of a video', () => {
  it('says it ended when it plays to the end without looping, and not once it plays again', async () => {
    jest.useFakeTimers();
    const { result } = await renderHook(() => useClip({ duration: 0.5 }, { autoplay: true }));
    for (let i = 0; i < 7; i++) {
      await act(async () => {
        jest.advanceTimersByTime(100);
      });
    }
    expect(result.current.ended).toBe(true);
    expect(result.current.playing).toBe(false);
    await act(async () => result.current.toggle());
    expect(result.current.ended).toBe(false);
    jest.useRealTimers();
  });
});

describe('useClip under a finger', () => {
  const player = () => Object.assign(cardPlayer(), { play: jest.fn(), pause: jest.fn() });
  const open = (card: VideoPlayer, range?: [number, number]) =>
    renderHook(() =>
      useClip({ uri: 'https://v/x.m3u8', duration: 30 }, { borrow: card, range, plays: 1 }),
    );

  it('waits, follows roughly, then lands exactly and plays on', async () => {
    const card = player();
    const { result } = await open(card);
    await act(() => result.current.scrub.start());
    expect(card.pause).toHaveBeenCalled();
    expect(result.current.scrubbing).toBe(true);
    await act(() => result.current.scrub.to(12));
    expect(card.currentTime).toBe(12);
    expect(card.scrubbingModeOptions).toEqual({ scrubbingModeEnabled: true });
    await act(() => result.current.scrub.end(14.2));
    expect(card).toMatchObject({
      currentTime: 14.2,
      seekTolerance: { toleranceBefore: 0, toleranceAfter: 0 },
      scrubbingModeOptions: {},
    });
    expect(card.play).toHaveBeenCalledTimes(1);
    expect(result.current.scrubbing).toBe(false);
  });

  it('stays in its step, which isn’t counted as another play', async () => {
    const card = player();
    const { result } = await open(card, [5, 9]);
    await act(() => result.current.scrub.start());
    await act(() => result.current.scrub.to(40));
    expect(result.current.time).toBeCloseTo(8.85);
    await act(() => result.current.scrub.to(0));
    expect(result.current.time).toBe(5);
    await act(() => result.current.scrub.end(5));
    expect(result.current.paused).toBe(false);
  });

  it('stays paused if it was', async () => {
    const card = Object.assign(player(), { playing: false });
    const { result } = await open(card);
    await act(() => result.current.scrub.start());
    await act(() => result.current.scrub.end(3));
    expect(card.play).not.toHaveBeenCalled();
  });
});

describe('useClip opening on a later step', () => {
  it('isn’t there while the player still shows the start of the video', async () => {
    const card = Object.assign(cardPlayer(), { currentTime: 0 });
    const { result } = await renderHook(() =>
      useClip({ uri: 'https://v/x.m3u8', duration: 30 }, { borrow: card, range: [12, 15] }),
    );
    const at = (currentTime: number) =>
      act(async () => {
        const heard = jest.mocked(useEventListener).mock.calls as unknown as [
          unknown,
          string,
          (e: object) => void,
        ][];
        heard.findLast(([, name]) => name === 'timeUpdate')![2]({ currentTime });
      });
    expect(result.current.there).toBe(false);
    await at(0.05);
    expect(result.current).toMatchObject({ there: false, time: 12 });
    await at(12.05);
    expect(result.current).toMatchObject({ there: true, time: 12.05 });
  });
});

describe('useClip whose recipe is asked for again', () => {
  const say = (name: string, e: object) =>
    act(async () => {
      const heard = jest.mocked(useEventListener).mock.calls as unknown as [
        unknown,
        string,
        (e: object) => void,
      ][];
      // As it last drew: for the status two hooks listen, the link's and the clip's own.
      const last = heard.filter(([, is]) => is === name).slice(name === 'statusChange' ? -2 : -1);
      last.forEach(([, , f]) => f(e));
    });
  const open = async () => {
    const player = Object.assign(cardPlayer(), { currentTime: 0, status: 'readyToPlay' });
    const uris: string[] = [];
    jest.mocked(usePlayer).mockImplementation((uri) => {
      if (uris.at(-1) !== uri) uris.push(uri!);
      return player;
    });
    const hook = await renderHook(
      ({ uri }: { uri: string }) =>
        useClip({ uri, duration: 30 }, { autoplay: true, range: [12, 20] }),
      { initialProps: { uri: 'https://v/x.m3u8?token=1' } },
    );
    await say('timeUpdate', { currentTime: 14 });
    return { ...hook, player, uris };
  };
  afterEach(() => jest.restoreAllMocks());

  it('keeps the link that works, and plays on', async () => {
    const { result, rerender, uris } = await open();
    await rerender({ uri: 'https://v/x.m3u8?token=2' });
    expect(uris).toEqual(['https://v/x.m3u8?token=1']);
    await say('timeUpdate', { currentTime: 14.5 });
    expect(result.current).toMatchObject({ there: true, time: 14.5 });
  });

  it('takes the new one when it fails, and is back at the same second of its step', async () => {
    const { result, rerender, player, uris } = await open();
    await say('statusChange', { status: 'error', error: { message: 'expired' } });
    await rerender({ uri: 'https://v/x.m3u8?token=2' });
    expect(uris.at(-1)).toBe('https://v/x.m3u8?token=2');
    // The new source begins at 0, which nobody sees.
    player.currentTime = 0;
    await say('timeUpdate', { currentTime: 0.1 });
    expect(result.current).toMatchObject({ there: false, time: 14 });
    await say('statusChange', { status: 'readyToPlay' });
    expect(player.currentTime).toBe(14);
    expect(player.play).toHaveBeenCalled();
    await say('timeUpdate', { currentTime: 14.1 });
    expect(result.current).toMatchObject({ there: true, time: 14.1 });
  });
});

describe('useClip on a screen that only shows the step', () => {
  it('redraws when the step changes, not with every tick, and its clock runs on', async () => {
    jest.useFakeTimers();
    let draws = 0;
    const { result } = await renderHook(() => {
      draws++;
      return useClip(
        { duration: 10 },
        { autoplay: true, redraw: (t) => (t < 2 ? 'step 1' : 'step 2') },
      );
    });
    const play = (ticks: number) =>
      act(async () => {
        for (let i = 0; i < ticks; i++) jest.advanceTimersByTime(100);
      });
    const before = draws;
    for (let i = 0; i < 15; i++) await play(1);
    expect(draws).toBe(before);
    expect(result.current.clock.get()).toBeCloseTo(1.5);
    for (let i = 0; i < 6; i++) await play(1);
    expect(result.current.time).toBeCloseTo(2, 0);
    expect(draws - before).toBeLessThanOrEqual(3);
    jest.useRealTimers();
  });
});

describe('useClip on its way to another place', () => {
  const listen = jest.requireMock('expo').useEventListener as jest.Mock;
  const say = (event: string, payload: object) =>
    act(async () => listen.mock.calls.findLast((c) => c[1] === event)![2](payload));
  const online = async (buffered: number) => {
    const card = { ...cardPlayer(), bufferedPosition: buffered, status: 'readyToPlay' };
    const hook = await renderHook(() =>
      useClip({ uri: 'https://v/x.m3u8', duration: 60 }, { autoplay: true, borrow: card as never }),
    );
    return hook.result;
  };

  it('says when that part has to load, until it plays from there', async () => {
    const clip = await online(10);
    await act(async () => clip.current.seek(40));
    expect(clip.current.coming).toEqual({ to: 40, waits: true });
    // Straight to the newest.
    await act(async () => clip.current.seek(50));
    await say('timeUpdate', { currentTime: 40.2 });
    expect(clip.current.coming).toEqual({ to: 50, waits: true });
    await say('timeUpdate', { currentTime: 50.1 });
    expect(clip.current.coming).toBeNull();
  });

  it('doesn’t wait for what’s loaded, unless the player says so after all', async () => {
    const clip = await online(60);
    await act(async () => clip.current.seek(40));
    expect(clip.current.coming).toEqual({ to: 40, waits: false });
    await say('statusChange', { status: 'loading' });
    expect(clip.current.coming).toEqual({ to: 40, waits: true });
  });
});
