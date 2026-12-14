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

// lucide ships an ESM build that Jest doesn't transform, and icons aren't under test:
// every icon renders nothing. (Test files with their own icon mock still override this.)
jest.mock(
  'lucide-react-native',
  () => new Proxy({}, { get: (_, name) => (name === '__esModule' ? false : () => null) }),
);

// Native headers are drawn by the OS, so tests never see them. A screen's own
// <Stack.Screen options> (no name) is drawn inline here instead: its headerRight, and its
// native search field as a TextInput, so tests can press Next or type a search.
jest.mock('expo-router', () => {
  const actual = jest.requireActual('expo-router');
  const React = jest.requireActual('react');
  const { TextInput } = jest.requireActual('react-native');
  type MockOptions = {
    headerShown?: boolean;
    headerRight?: (props: object) => unknown;
    headerSearchBarOptions?: {
      placeholder?: string;
      onChangeText?: (e: { nativeEvent: { text: string } }) => void;
    };
  };
  const InlineHeader = ({ options }: { options?: MockOptions }) => {
    if (!options || typeof options === 'function' || options.headerShown === false) return null;
    const search = options.headerSearchBarOptions;
    return React.createElement(
      React.Fragment,
      null,
      options.headerRight?.({}) ?? null,
      search
        ? React.createElement(TextInput, {
            placeholder: search.placeholder,
            onChangeText: (text: string) => search.onChangeText?.({ nativeEvent: { text } }),
          })
        : null,
    );
  };
  const Screen = (props: { name?: string; options?: MockOptions }) =>
    props.name
      ? React.createElement(actual.Stack.Screen, props)
      : React.createElement(InlineHeader, props);
  const Stack = Object.assign((props: object) => React.createElement(actual.Stack, props), {
    ...actual.Stack,
    Screen,
  });
  return { ...actual, Stack };
});

// Native sheets (@expo/ui) don't render in Jest: show the content while presented.
jest.mock('@expo/ui', () => {
  const React = jest.requireActual('react');
  return {
    BottomSheet: ({ isPresented, children }: { isPresented: boolean; children: unknown }) =>
      isPresented ? React.createElement(React.Fragment, null, children) : null,
    RNHostView: ({ children }: { children: unknown }) =>
      React.createElement(React.Fragment, null, children),
  };
});
