import {
  createContext,
  use,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Pressable, useWindowDimensions, View, type HostInstance } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { Button, useFloatShadow, useReducedMotion } from '@/ui';

/** Under its button, and the least there is to the screen's edge. */
const [UNDER, EDGE] = [8, 12];
/** Round what's in it, and its corners. */
const [PAD, ROUND] = [12, 24];
const SOFT = { duration: 380, dampingRatio: 0.82 };
const FADES = 180;
/** By now the panel is solid: what's in it comes only then. */
const SOLID = 90;

const Show = createContext<(panel: ReactNode) => void>(() => {});

/** Round a page as big as the screen: panels lie over all of it. `onOpen` hears of one that's open. */
export function PanelHost({
  onOpen,
  children,
}: {
  onOpen: (open: boolean) => void;
  children: ReactNode;
}) {
  const [panel, setPanel] = useState<ReactNode>(null);
  const open = panel !== null;
  useEffect(() => onOpen(open), [open, onOpen]);
  return (
    <Show value={setPanel}>
      {children}
      {panel}
    </Show>
  );
}

type Size = { width: number; height: number };
export type Box = Size & { x: number; y: number };

/** Where a panel this big goes: under its button on the same edge, over it when there's no room, on the screen. */
export function placeOf(
  button: Box,
  size: Size,
  edge: 'left' | 'right',
  screen: { width: number; top: number; bottom: number },
): Box {
  const x = edge === 'left' ? button.x : button.x + button.width - size.width;
  const under = button.y + button.height + UNDER;
  const over = button.y - UNDER - size.height;
  const lowest = screen.bottom - EDGE - size.height;
  const y = under <= lowest || over < screen.top + EDGE ? Math.min(under, lowest) : over;
  return {
    ...size,
    x: Math.max(EDGE, Math.min(x, screen.width - EDGE - size.width)),
    y: Math.max(screen.top + EDGE, y),
  };
}

/**
 * A button and what it opens, a panel in the button's own fill: it grows out of the button on a soft spring and goes
 * back into it. The button stays where it is. A tap anywhere else closes it. Needs `PanelHost` round the page.
 */
export function WithPanel({
  label,
  says,
  edge,
  guess,
  children,
}: {
  /** What it's for, for a screen reader, and what the button says. */
  label: string;
  says: string;
  /** Which edges are in line. */
  edge: 'left' | 'right';
  /** How big what's in it is, until it says so itself. */
  guess: Size;
  children: ReactNode;
}) {
  const show = use(Show);
  const anchor = useRef<HostInstance>(null);
  const [from, setFrom] = useState<Box | null>(null);
  const [leaving, setLeaving] = useState(false);
  const toggle = () => {
    if (from) return setLeaving(!leaving);
    anchor.current?.measureInWindow((x, y, width, height) => {
      setLeaving(false);
      setFrom({ x, y, width, height });
    });
  };
  // Drawn by the host, and again whenever this is: it shows what you have now.
  useEffect(() => {
    if (from)
      show(
        <Panel
          {...{ label, from, edge, guess, leaving }}
          onLeave={() => setLeaving(true)}
          onLeft={() => setFrom(null)}>
          {children}
        </Panel>,
      );
  });
  useEffect(() => (from ? () => show(null) : undefined), [from, show]);
  return (
    <View ref={anchor} collapsable={false}>
      <Button
        size="sm"
        variant="secondary"
        label={says}
        accessibilityLabel={`${label}, ${says}`}
        onPress={toggle}
      />
    </View>
  );
}

function Panel({
  label,
  from,
  edge,
  guess,
  leaving,
  onLeave,
  onLeft,
  children,
}: {
  label: string;
  from: Box;
  edge: 'left' | 'right';
  guess: Size;
  leaving: boolean;
  onLeave: () => void;
  onLeft: () => void;
  children: ReactNode;
}) {
  const still = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const boxShadow = useFloatShadow().boxShadow;
  const [size, setSize] = useState(guess);
  const out = 2 * (PAD + 1);
  const to = placeOf(from, { width: size.width + out, height: size.height + out }, edge, {
    ...{ width, top: insets.top, bottom: height - insets.bottom },
  });
  const part = useSharedValue(0);
  // Apple's wheels came up empty now and then (the owner's phone, 2026-12-24). So they never sit in anything
  // see-through: they're put in once the panel is solid, under a cover that fades, and is gone once it's open.
  const [solid, setSolid] = useState(false);
  const [there, setThere] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSolid(true), SOLID);
    return () => clearTimeout(id);
  }, []);
  const left = useEffectEvent(onLeft);
  useEffect(() => {
    const gone = () => (leaving ? left() : setThere(true));
    const done = (whole?: boolean) => {
      'worklet';
      if (whole) scheduleOnRN(gone);
    };
    const goal = leaving ? 0 : 1;
    part.set(still ? withTiming(goal, { duration: FADES }, done) : withSpring(goal, SOFT, done));
  }, [leaving, still, part]);
  const frame = useAnimatedStyle(() => {
    const p = part.get();
    const at = still ? 1 : p;
    const between = (a: number, b: number) => a + (b - a) * at;
    return {
      ...{ left: between(from.x, to.x), top: between(from.y, to.y) },
      ...{ width: between(from.width, to.width), height: between(from.height, to.height) },
      borderRadius: between(from.height / 2, ROUND),
      // On the button it is the button, whose words are to be read.
      opacity: still ? p : interpolate(p, [0, 0.12], [0, 1], 'clamp'),
    };
  });
  const cover = useAnimatedStyle(() => ({
    opacity: still ? 0 : interpolate(part.get(), [0.35, 0.9], [1, 0], 'clamp'),
  }));
  return (
    <View
      accessibilityViewIsModal
      onAccessibilityEscape={onLeave}
      pointerEvents={leaving ? 'none' : 'auto'}
      className="absolute inset-0">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Close, ${label}`}
        onPress={onLeave}
        className="absolute inset-0"
      />
      <Animated.View
        className="absolute rounded-lg border border-secondary-subtle bg-secondary"
        style={[{ boxShadow, borderCurve: 'continuous' }, frame]}>
        <View className="flex-1 items-center overflow-hidden">
          <View style={{ padding: PAD }}>
            <View
              style={solid ? undefined : guess}
              onLayout={({ nativeEvent: { layout } }) => {
                // The phone's own picker says its size a moment later.
                if (layout.width > 100 && layout.height > 100)
                  setSize({ width: layout.width, height: layout.height });
              }}>
              {solid ? children : null}
            </View>
            {there && !leaving ? null : (
              <Animated.View
                pointerEvents="none"
                className="absolute inset-0 bg-secondary"
                style={cover}
              />
            )}
          </View>
        </View>
      </Animated.View>
    </View>
  );
}
