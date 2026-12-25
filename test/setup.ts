/**
 * Jest setup for screen tests: stand-ins for native modules that don't run under Jest.
 * Uniwind classes are kept as-is (no styles under Jest); tests check behaviour and accessibility.
 */
import { Image } from 'react-native';

jest.mock('expo-video', () => {
  const player = {
    play: jest.fn(),
    pause: jest.fn(),
    replay: jest.fn(),
    seekBy: jest.fn(),
    release: jest.fn(),
    replaceAsync: jest.fn(async () => {}),
    addListener: jest.fn(() => ({ remove: jest.fn() })),
    status: 'readyToPlay',
    currentTime: 0,
    playing: false,
  };
  return {
    createVideoPlayer: () => player,
    VideoView: () => null,
  };
});
// A picture's size comes from the phone.
Object.assign(Image, { getSize: () => {} });
// Its second thread doesn't exist here: run at once.
jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (run: (...args: unknown[]) => void, ...args: unknown[]) => run(...args),
  scheduleOnUI: (run: (...args: unknown[]) => void, ...args: unknown[]) => run(...args),
}));
// With worklets there, gestures reach for a part of the phone that isn't.
jest.mock(
  '../node_modules/react-native-gesture-handler/lib/module/handlers/gestures/installUIRuntimeBindings',
  () => ({ installUIRuntimeBindings: () => {} }),
);
jest.mock('expo-audio', () => ({
  setAudioModeAsync: jest.fn(async () => {}),
  createAudioPlayer: jest.fn(() => ({ play: jest.fn(), pause: jest.fn(), remove: jest.fn() })),
}));
// The phone's own notifications: a list of what's waiting (`scheduled`), and the last one tapped.
jest.mock('expo-notifications', () => {
  const { useSyncExternalStore } = jest.requireActual('react');
  const scheduled = new Map<string, { identifier: string }>();
  const heard = new Set<() => void>();
  let last: unknown = null;
  const tap = (response: unknown) => {
    last = response;
    heard.forEach((f) => f());
  };
  return {
    scheduled,
    tap,
    setNotificationHandler: jest.fn(),
    addNotificationReceivedListener: jest.fn(() => ({ remove: () => {} })),
    getExpoPushTokenAsync: jest.fn(async () => ({ data: 'ExponentPushToken[test]' })),
    setNotificationChannelAsync: jest.fn(async () => {}),
    getPermissionsAsync: jest.fn(async () => ({ status: 'granted', granted: true })),
    requestPermissionsAsync: jest.fn(async () => ({ status: 'granted', granted: true })),
    getAllScheduledNotificationsAsync: jest.fn(async () => [...scheduled.values()]),
    scheduleNotificationAsync: jest.fn(async (n: { identifier: string }) => {
      scheduled.set(n.identifier, n);
    }),
    cancelScheduledNotificationAsync: jest.fn(async (id: string) => scheduled.delete(id)),
    clearLastNotificationResponse: () => tap(null),
    useLastNotificationResponse: () =>
      useSyncExternalStore(
        (f: () => void) => {
          heard.add(f);
          return () => heard.delete(f);
        },
        () => last,
      ),
    PermissionStatus: { UNDETERMINED: 'undetermined' },
    AndroidImportance: { MAX: 5 },
    SchedulableTriggerInputTypes: { DATE: 'date' },
  };
});
jest.mock('expo-image-manipulator', () => ({
  ImageManipulator: { manipulate: jest.fn() },
  SaveFormat: { JPEG: 'jpeg' },
}));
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
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// lucide ships an ESM build that Jest doesn't transform, and icons aren't under test:
// every icon renders nothing. (Test files with their own icon mock still override this.)
jest.mock(
  'lucide-react-native',
  () => new Proxy({}, { get: (_, name) => (name === '__esModule' ? false : () => null) }),
);

// Native headers are drawn by the OS, so tests never see them. A screen's own
// <Stack.Screen options> (no name) is drawn inline here instead: its headerLeft and headerRight, and its
// native search field as a TextInput, so tests can press Next or type a search.
jest.mock('expo-router', () => {
  const actual = jest.requireActual('expo-router');
  const React = jest.requireActual('react');
  const { TextInput } = jest.requireActual('react-native');
  type MockOptions = {
    headerShown?: boolean;
    headerLeft?: (props: object) => unknown;
    unstable_headerLeftItems?: (props: object) => { element?: unknown }[];
    unstable_headerRightItems?: (props: object) => { element?: unknown }[];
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
      options.headerLeft?.({}) ?? null,
      options.headerRight?.({}) ?? null,
      // iOS header items (our own buttons without the system's glass).
      ...[options.unstable_headerLeftItems, options.unstable_headerRightItems].map(
        (items) => items?.({})[0]?.element ?? null,
      ),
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
  // Apple's zoom transition is native-only: in Jest it just draws its child.
  const Link = Object.assign(
    (props: object) => React.createElement(actual.Link, props),
    actual.Link,
    { AppleZoom: ({ children }: { children: unknown }) => children },
  );
  return { ...actual, Stack, Link };
});

// Gestures (swipes) aren't simulated in Jest: GestureDetector just draws its child. Swipe logic
// lives in plain functions that tests call directly.
jest.mock('react-native-gesture-handler', () => ({
  ...jest.requireActual('react-native-gesture-handler'),
  GestureDetector: ({ children }: { children: unknown }) => children,
}));

// The native pager doesn't render in Jest: show only its first page.
jest.mock('react-native-pager-view', () => {
  const React = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  const Pager = ({
    children,
    initialPage = 0,
    style,
  }: {
    children: unknown;
    initialPage?: number;
    style?: unknown;
  }) => React.createElement(View, { style }, React.Children.toArray(children)[initialPage] ?? null);
  return { __esModule: true, default: Pager };
});

// Nor does the feed scroll: the web's own, which shows only the recipe it opens on.
jest.mock('../src/features/recipe/feed-pager', () =>
  jest.requireActual('../src/features/recipe/feed-pager.web'),
);

// The native iOS menu (@expo/ui/swift-ui) doesn't render in Jest: the trigger is a button that
// shows the items as menu items.
jest.mock('@expo/ui/swift-ui', () => {
  const React = jest.requireActual('react');
  const { Pressable, Text, View } = jest.requireActual('react-native');
  const Plain = ({ children }: { children?: unknown }) =>
    React.createElement(React.Fragment, null, children ?? null);
  // The trigger's accessible name: the `label` of the IconButton drawn inside it.
  const nameOf = (node: unknown): string | undefined => {
    const props = (node as { props?: { label?: unknown; children?: unknown } })?.props;
    if (!props) return undefined;
    if (typeof props.label === 'string') return props.label;
    return nameOf(props.label) ?? nameOf(props.children);
  };
  // Buttons inside a menu are its items; elsewhere (NativeIconButton) they are plain buttons.
  const InMenu = React.createContext(false);
  function Menu({
    label,
    modifiers = [],
    children,
  }: {
    label: unknown;
    modifiers?: { name: string; args: unknown[] }[];
    children: unknown;
  }) {
    const [open, setOpen] = React.useState(false);
    const named = modifiers.find((m) => m.name === 'accessibilityLabel')?.args[0];
    return React.createElement(
      View,
      null,
      React.createElement(Pressable, {
        accessibilityRole: 'button',
        accessibilityLabel: (named as string | undefined) ?? nameOf(label),
        onPress: () => setOpen(true),
      }),
      open
        ? React.createElement(
            InMenu.Provider,
            { value: true },
            React.createElement(View, { accessibilityRole: 'menu' }, children),
          )
        : null,
    );
  }
  function Button({
    onPress,
    label,
    modifiers = [],
  }: {
    onPress: () => void;
    label?: string;
    modifiers?: { name: string; args: unknown[] }[];
  }) {
    const title = label;
    const named = modifiers.find((m) => m.name === 'accessibilityLabel')?.args[0];
    const inMenu = React.useContext(InMenu);
    return React.createElement(
      Pressable,
      {
        accessibilityRole: inMenu ? 'menuitem' : 'button',
        accessibilityLabel: (named as string | undefined) ?? title,
        disabled: modifiers.some((m) => m.name === 'disabled' && m.args[0]),
        onPress,
      },
      React.createElement(Text, null, title),
    );
  }
  type MockPickerOption = React.ReactElement<{
    children: string;
    modifiers?: { name: string; args: unknown[] }[];
  }>;
  // The segmented picker: one radio per option (its value comes from the option's tag modifier).
  function Picker({
    selection,
    onSelectionChange,
    children,
  }: {
    selection: unknown;
    onSelectionChange: (v: unknown) => void;
    children: React.ReactElement<{
      children: string;
      modifiers?: { name: string; args: unknown[] }[];
    }>[];
  }) {
    return React.createElement(
      View,
      { accessibilityRole: 'radiogroup' },
      React.Children.map(children, (child: MockPickerOption) => {
        const value = child.props.modifiers?.find((m: { name: string }) => m.name === 'tag')
          ?.args[0];
        return React.createElement(
          Pressable,
          {
            accessibilityRole: 'radio',
            accessibilityLabel: child.props.children,
            accessibilityState: { checked: value === selection },
            onPress: () => onSelectionChange(value),
          },
          React.createElement(Text, null, child.props.children),
        );
      }),
    );
  }
  // A popover: what opens it, and what's in it while it's open.
  const Popover = ({ isPresented, children }: { isPresented?: boolean; children: unknown[] }) =>
    React.createElement(React.Fragment, null, children[0], isPresented ? children[1] : null);
  Popover.Trigger = Plain;
  Popover.Content = Plain;
  return {
    Host: Plain,
    RNHostView: Plain,
    Popover,
    Picker,
    Text: ({ children }: { children: string }) => React.createElement(Text, null, children),
    VStack: Plain,
    HStack: Plain,
    ScrollView: Plain,
    Menu,
    Button,
    Label: () => null,
    Image: () => null,
  };
});
// Modifiers record their name and arguments, so the Menu mock can read its accessibility label.
jest.mock(
  '@expo/ui/swift-ui/modifiers',
  () =>
    new Proxy(
      {},
      {
        get: (_, name) =>
          name === 'shapes'
            ? new Proxy({}, { get: () => () => ({}) })
            : (...args: unknown[]) => ({ name, args }),
      },
    ),
);

// Press and hold (`HoldMenu` on iOS, the router's link menu): the view, and its choices beside it.
jest.mock('expo-router/build/link/preview/native', () => {
  const React = jest.requireActual('react');
  const { Pressable } = jest.requireActual('react-native');
  return {
    ...jest.requireActual('expo-router/build/link/preview/native'),
    NativeLinkPreview: ({ children }: { children?: unknown }) =>
      React.createElement(React.Fragment, null, children),
    NativeLinkPreviewAction: (p: { title: string; onSelected: () => void; children?: unknown }) =>
      p.children
        ? React.createElement(React.Fragment, null, p.children)
        : React.createElement(Pressable, {
            accessibilityRole: 'menuitem',
            accessibilityLabel: p.title,
            onPress: p.onSelected,
          }),
  };
});

// iOS's own date and time picker: `fireEvent(picker, 'valueChange', {}, date)` picks.
jest.mock('@react-native-community/datetimepicker', () => {
  const React = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: (props: object) => React.createElement(View, props),
  };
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

// Tests run on a phone-sized screen (iPhone 16, 393 x 852), not React Native's default 750 x 1334.
{
  const { Dimensions } = jest.requireActual('react-native');
  const phone = { width: 393, height: 852, scale: 3, fontScale: 1 };
  Dimensions.set({ window: phone, screen: phone });
}

// Haptics: recorded, not felt.
jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: {
    Light: 'light',
    Medium: 'medium',
    Heavy: 'heavy',
    Soft: 'soft',
    Rigid: 'rigid',
  },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

// Measuring a view answers with a card in the middle of the screen (natively: where it is).
{
  const { default: methods } = jest.requireActual(
    '@react-native/jest-preset/jest/MockNativeMethods',
  ) as { default: { measureInWindow: jest.Mock } };
  methods.measureInWindow.mockImplementation(
    (done: (x: number, y: number, width: number, height: number) => void) =>
      done(66, 110, 260, 390),
  );
}
