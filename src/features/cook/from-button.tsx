import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { BackHandler, Platform, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Reanimated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { flightDrag, flyHome, frameAt, GROW, looseAt, lowerAt, makeFlight } from '@/lib/flight';
import { phoneCorner } from '@/lib/phone-corners';
import { haptic, Text, useReducedMotion } from '@/ui';

/** Reduce Motion: it only fades. */
const FADES = 180;
const IOS = Platform.OS === 'ios';
/**
 * iOS: a pull from the top is the list's own bounce. Past `COMES` of it the page comes loose, a little smaller
 * the further (`SMALL` at `FAR`), and let go past `GOES` it goes back into its button. Short of that it only bounces.
 */
const [COMES, GOES, FAR, SMALL] = [40, 80, 100, 0.92];

/** What a list's pull does to the page: all on the UI thread, with its offset. */
export type Pull = {
  begin: (y: number) => void;
  move: (y: number) => void;
  end: (y: number) => void;
};

/** Where the page comes from: the button's left and bottom edge, from the screen's, its height and its words. */
export type FromPlace = { left: number; bottom: number; height: number; label: string };
/** `width`: the button's, which it says itself. `there`: the page is all the way open to begin with. */
export function useFromButton(there: boolean) {
  const [flight] = useState(() => {
    const made = makeFlight();
    made.grown.set(there ? 1 : 0);
    return made;
  });
  const width = useSharedValue(100);
  const reset = () => {
    flight.loose.x.set(0);
    flight.loose.y.set(0);
    flight.loose.scale.set(1);
  };
  return { flight, width, reset };
}
export type FromButton = ReturnType<typeof useFromButton>;

/** The list in such a page, for its drag to work with. */
export type DragWith = {
  scrolls: ReturnType<typeof Gesture.Native>;
  /** Whether it stands at its top: only then does a drag down take the page off. */
  onTop: (top: boolean) => void;
  /** Something is open over it, with swipes of its own: the page stays. */
  onPanel: (open: boolean) => void;
  /** The page is in your hand: the list keeps still. */
  still: boolean;
  pull: Pull;
};

/**
 * A page that grows out of a button at the bottom left, and shrinks back into it: with `leaving`, pulled down
 * from its top, or dragged to the right. As in every flight (`flight.ts`) nothing in it changes size: the page is as big as the
 * screen throughout, scaled behind two windows, with its top on the button's.
 */
export function GrownPage({
  by: { flight, width: buttonWidth, reset },
  place,
  leaving,
  onLeave,
  onEscape,
  onLanded,
  children,
}: {
  by: FromButton;
  place: FromPlace;
  leaving: boolean;
  /** It goes back into its button: none when there's no page behind it, and then it only bounces. */
  onLeave?: () => void;
  /** VoiceOver's way out when there's nothing behind it. */
  onEscape: () => void;
  onLanded: () => void;
  children: (drag: DragWith) => ReactNode;
}) {
  const screen = useWindowDimensions();
  const { width, height } = screen;
  const corner = phoneCorner(screen);
  const still = useReducedMotion();
  const { grown, loose } = flight;
  const shown = useSharedValue(1);
  const [held, setHeld] = useState(false);
  const [top, setTop] = useState(true);
  const [panel, setPanel] = useState(false);
  const [scrolls] = useState(() => Gesture.Native());
  /** Let go of on its way home: it's flying already. */
  const thrown = useSharedValue(false);

  const landed = () => {
    reset();
    onLanded();
  };
  const grow = useEffectEvent(() => {
    thrown.set(false);
    if (grown.get() === 1) return;
    if (!still) return grown.set(withTiming(1, { duration: GROW }));
    grown.set(1);
    shown.set(0);
    shown.set(withTiming(1, { duration: FADES }));
  });
  const shrink = useEffectEvent(() => {
    if (thrown.get()) return;
    if (!still) return flyHome(flight, landed);
    shown.set(withTiming(0, { duration: FADES }));
    setTimeout(landed, FADES);
  });
  // Tapped again on its way back, it turns round.
  useEffect(() => {
    if (leaving) shrink();
    else grow();
  }, [leaving]);
  const back = useEffectEvent(() => onLeave?.());
  const leave = () => onLeave?.();
  const can = Boolean(onLeave) && !leaving;
  useEffect(() => {
    if (!can) return;
    const heard = BackHandler.addEventListener('hardwareBackPress', () => {
      back();
      return true;
    });
    return () => heard.remove();
  }, [can]);

  /** A pull that began at the top; and far enough to go when you let go. */
  const pulling = useSharedValue(false);
  const goes = useSharedValue(false);
  const pulls = IOS && can;
  const pull: Pull = {
    begin: (y) => {
      'worklet';
      pulling.set(pulls && y <= 0.5);
      goes.set(false);
    },
    move: (y) => {
      'worklet';
      if (!pulling.get()) return;
      const far = -y;
      if (!still) loose.scale.set(interpolate(far, [COMES, FAR], [1, SMALL], 'clamp'));
      // One tap to feel: let go now and it goes.
      if (far >= GOES !== goes.get()) {
        goes.set(far >= GOES);
        if (far >= GOES) scheduleOnRN(haptic, 'tap');
      }
    },
    end: (y) => {
      'worklet';
      if (!pulling.get() || -y < GOES) return;
      // The bounce runs back under it on its own.
      pulling.set(false);
      loose.scale.set(withTiming(1, { duration: GROW }));
      scheduleOnRN(leave);
    },
  };
  // Android's lists don't bounce: there a drag down from the top takes it off. To the right it does anywhere.
  const drag = flightDrag(flight, {
    ...{
      enabled: can && !panel && (IOS || top || held) && !still,
      ways: IOS ? 'right' : 'down',
      width,
    },
    onStart: () => {
      'worklet';
      scheduleOnRN(setHeld, true);
    },
    onStay: () => {
      'worklet';
      scheduleOnRN(setHeld, false);
    },
    onHome: () => {
      thrown.set(true);
      onLeave?.();
    },
    onLanded: landed,
  }).simultaneousWithExternalGesture(scrolls);

  /** The button: its middle, its size and its corners. */
  const spotOf = (w: number) => {
    'worklet';
    const { left: x, bottom, height: h } = place;
    return { x: x + w / 2, y: height - bottom - h / 2, w, h, r: h / 2 };
  };
  const stage = useAnimatedStyle(() => ({
    ...looseAt(loose.x.get(), loose.y.get(), loose.scale.get()),
    opacity: shown.get(),
  }));
  // All the way there and not in your hand, its corners are the phone's own: square.
  const frame = useAnimatedStyle(() => {
    const there = grown.get() === 1 && loose.scale.get() === 1;
    return frameAt(grown.get(), spotOf(buttonWidth.get()), screen, there ? 0 : corner);
  });
  const lower = useAnimatedStyle(() => {
    const there = grown.get() === 1 && loose.scale.get() === 1;
    return lowerAt(grown.get(), spotOf(buttonWidth.get()), screen, there ? 0 : corner);
  });
  // The lower window is slid up to cut the bottom: the page takes that back, so its top stays the frame's.
  const inside = useAnimatedStyle(() => {
    const [slid] = lowerAt(grown.get(), spotOf(buttonWidth.get()), screen, 0).transform;
    return { transform: [{ translateY: -slid.translateY }] };
  });
  // Near the button it's the button: its colour, and its words at their own size.
  const cover = useAnimatedStyle(() => ({
    opacity: interpolate(grown.get(), [0.1, 0.5], [1, 0], 'clamp'),
  }));
  const label = useAnimatedStyle(() => {
    const g = grown.get();
    const { x, y } = spotOf(buttonWidth.get());
    return {
      opacity: interpolate(g, [0, 0.35], [1, 0], 'clamp'),
      transform: [
        { translateX: (x - width / 2) * (1 - g) },
        { translateY: (y - height / 2) * (1 - g) },
      ],
    };
  });
  // What's behind is darker while the page is over it, or the two would run into each other.
  const dim = useAnimatedStyle(() => ({
    opacity: 0.5 * grown.get() * shown.get() * interpolate(loose.scale.get(), [0.55, 1], [0.5, 1]),
  }));
  const fill = { position: 'absolute', top: 0, left: 0, width, height } as const;
  const cut = { ...fill, overflow: 'hidden', borderCurve: 'continuous' } as const;

  return (
    <GestureDetector gesture={drag}>
      <View
        collapsable={false}
        pointerEvents={leaving ? 'none' : 'box-none'}
        aria-hidden={leaving}
        onAccessibilityEscape={onLeave ?? onEscape}
        className="absolute inset-0 overflow-hidden">
        <Reanimated.View pointerEvents="none" className="bg-scrim" style={[fill, dim]} />
        <Reanimated.View pointerEvents="box-none" style={[fill, stage]}>
          <Reanimated.View pointerEvents="box-none" style={[cut, frame]}>
            <Reanimated.View pointerEvents="box-none" style={[cut, lower]}>
              <Reanimated.View pointerEvents="box-none" style={[fill, inside]}>
                {children({ scrolls, onTop: setTop, onPanel: setPanel, still: held, pull })}
              </Reanimated.View>
              <Reanimated.View
                pointerEvents="none"
                className="bg-secondary"
                style={[fill, cover]}
              />
            </Reanimated.View>
          </Reanimated.View>
          <Reanimated.View
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            className="items-center justify-center"
            style={[fill, label]}>
            <Text variant="button">{place.label}</Text>
          </Reanimated.View>
        </Reanimated.View>
      </View>
    </GestureDetector>
  );
}
