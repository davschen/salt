/**
 * Jest setup for screen tests: stand-ins for native modules that don't run under Jest.
 * Uniwind classes are kept as-is (no styles under Jest); tests check behaviour and accessibility.
 */
jest.mock('expo-video', () => {
  const player = {
    play: jest.fn(),
    pause: jest.fn(),
    replay: jest.fn(),
    seekBy: jest.fn(),
    currentTime: 0,
    playing: false,
  };
  return {
    useVideoPlayer: () => player,
    VideoView: () => null,
  };
});
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true, assets: null })),
}));
jest.mock('expo-linear-gradient', () => ({
  LinearGradient: ({ children }: { children?: unknown }) => children ?? null,
}));
jest.mock('expo-blur', () => ({ BlurView: () => null }));
jest.mock('expo', () => ({ ...jest.requireActual('expo'), useEventListener: jest.fn() }));
jest.mock('uniwind', () => ({
  useCSSVariable: () => '#000000',
  ScopedTheme: ({ children }: { children: unknown }) => children,
  useUniwind: () => ({ theme: 'light' }),
  Uniwind: { setTheme: jest.fn() },
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
