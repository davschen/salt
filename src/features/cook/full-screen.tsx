import { Minimize2 } from 'lucide-react-native';
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { BackHandler, Pressable, useWindowDimensions, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Reanimated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import {
  edgesAt,
  flightDrag,
  flyHome,
  frameAt,
  GROW,
  insideAt,
  looseAt,
  lowerAt,
  makeFlight,
  wholeOf,
} from '@/lib/flight';
import { FlyingVideo } from '@/lib/flying-video';
import { phoneCorner } from '@/lib/phone-corners';
import { haptic, NativeIconButton, PlayBadge, useReducedMotion } from '@/ui';

import { videoSpot } from './video-size';

/** Reduce Motion: out and in again, instead of growing. */
const BLINK = 140;

/** Cook mode's video on the full screen: how far it is, and the ways in and out. */
export function useFullScreen() {
  const [flight] = useState(makeFlight);
  const { grown, loose } = flight;
  const shown = useSharedValue(1);
  const still = useReducedMotion();
  const [state, setState] = useState<'no' | 'open' | 'leaving'>('no');

  const rest = () => {
    loose.x.set(0);
    loose.y.set(0);
    loose.scale.set(1);
  };
  const landed = () => {
    rest();
    setState('no');
  };
  /** Reduce Motion: it's gone for a moment, and there. */
  const blink = (to: number, then?: () => void) =>
    shown.set(
      withTiming(0, { duration: BLINK }, () => {
        grown.set(to);
        shown.set(withTiming(1, { duration: BLINK }));
        if (then) scheduleOnRN(then);
      }),
    );
  const open = () => {
    rest();
    setState('open');
    if (still) blink(1);
    else grown.set(withTiming(1, { duration: GROW }));
  };
  const close = () => {
    if (state !== 'open') return;
    setState('leaving');
    if (still) blink(0, landed);
    else flyHome(flight, landed);
  };

  const back = useEffectEvent(close);
  const full = state !== 'no';
  useEffect(() => {
    if (!full) return;
    const heard = BackHandler.addEventListener('hardwareBackPress', () => {
      back();
      return true;
    });
    return () => heard.remove();
  }, [full]);
  const leave = () => setState('leaving');
  return { flight, shown, state, full, open, close, leave, landed };
}
export type FullScreen = ReturnType<typeof useFullScreen>;

/**
 * Cook mode's video, over the page, so the page can change under it: in its card, small in the timer's
 * corner (`swap` 1), or on the full screen. Nothing in it changes size (`flight.ts`).
 */
export function StepVideo({
  by: { flight, shown },
  swap,
  place: { left, top, card, high },
  shape,
  children,
}: {
  by: FullScreen;
  swap: SharedValue<number>;
  /** The card on the page: the video's height in it is `high`. */
  place: { left: number; top: number; card: number; high: number };
  /** The video's width over its height. */
  shape: number;
  children: ReactNode;
}) {
  const screen = useWindowDimensions();
  const whole = wholeOf(shape, screen);
  const corner = phoneCorner(screen);
  const { grown, loose } = flight;
  const stage = useAnimatedStyle(() => ({
    ...looseAt(loose.x.get(), loose.y.get(), loose.scale.get()),
    opacity: shown.get(),
  }));
  // All the way there and not in your hand, its corners are the phone's own: square.
  const frame = useAnimatedStyle(() => {
    const there = grown.get() === 1 && loose.scale.get() === 1;
    const spot = videoSpot(swap.get(), { left, top, card, high });
    return frameAt(grown.get(), spot, screen, there ? 0 : corner);
  });
  const lower = useAnimatedStyle(() => {
    const there = grown.get() === 1 && loose.scale.get() === 1;
    const spot = videoSpot(swap.get(), { left, top, card, high });
    return lowerAt(grown.get(), spot, screen, there ? 0 : corner);
  });
  const inside = useAnimatedStyle(() =>
    insideAt(grown.get(), videoSpot(swap.get(), { left, top, card, high }), screen, whole),
  );
  return <FlyingVideo {...{ screen, whole, stage, frame, lower, inside }} video={children} />;
}

/**
 * What's on the full screen: the sound, the way back, and a timer that rings. Tap to pause or play, drag
 * down (or right) to take it off. It stays where it is: only the video moves.
 */
export function OnFullScreen({
  by,
  playing,
  paused,
  onToggle,
  sound,
  ringing,
}: {
  by: FullScreen;
  playing: boolean;
  /** Paused by you: shows the play button. */
  paused: boolean;
  onToggle: () => void;
  sound: ReactNode;
  ringing?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { grown, loose } = by.flight;
  const edges = useAnimatedStyle(() => ({ opacity: edgesAt(grown.get(), loose.scale.get()) }));
  const nothing = () => {
    'worklet';
  };
  const drag = flightDrag(by.flight, {
    enabled: by.state === 'open',
    ...{ ways: 'down', width, onStart: nothing, onStay: nothing },
    ...{ onHome: by.leave, onLanded: by.landed },
  });
  return (
    <GestureDetector gesture={drag}>
      <View
        accessibilityViewIsModal
        onAccessibilityEscape={by.close}
        collapsable={false}
        className="absolute inset-0">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={playing ? 'Pause' : 'Play'}
          onPress={() => {
            haptic('tap');
            onToggle();
          }}
          className="absolute inset-0"
        />
        <Reanimated.View pointerEvents="box-none" className="absolute inset-0" style={edges}>
          <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
            <PlayBadge visible={paused} />
          </View>
          <View
            pointerEvents="box-none"
            className="absolute inset-x-5 items-center"
            style={{ top: insets.top + 8 }}>
            {ringing}
          </View>
          <View className="absolute right-5 flex-row gap-2" style={{ bottom: insets.bottom + 12 }}>
            {sound}
            <NativeIconButton
              symbol="arrow.down.right.and.arrow.up.left"
              icon={Minimize2}
              label="Leave full screen"
              dark
              onPress={by.close}
            />
          </View>
        </Reanimated.View>
      </View>
    </GestureDetector>
  );
}
