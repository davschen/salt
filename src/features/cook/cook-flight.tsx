import { useRouter } from 'expo-router';
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { BackHandler, Pressable, useWindowDimensions, View } from 'react-native';
import Reanimated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { frameAt, lowerAt } from '@/lib/flight';
import { aboveTabBar, COOK_BAR_HEIGHT, useStack } from '@/lib/layout';
import { useCookFrom } from '@/lib/open-cook';
import { phoneCorner } from '@/lib/phone-corners';
import { PlayersWait } from '@/lib/players';
import { haptic, OnVideo, useReducedMotion } from '@/ui';

import { BarFace, useBarColors, useBarItem } from './continue-bar';

/** Both ways, only for cook mode (owner, 2026-12-25): a touch slower than the other flights, easing out more. */
const FLIES = { duration: 500, easing: Easing.bezier(0.25, 1, 0.5, 1) };
/** Reduce Motion: it only fades. */
const FADES = 180;
/** The last part of its way into the bar, where it turns into it. */
const TURNS = 0.4;
/** The bar's own place: from the screen's edges, and its corners. */
const [SIDE, ROUND] = [20, 20];

/**
 * Cook mode's way in and out: it grows out of the Continue bar and goes back into it, over a page that stays as it is.
 * Opened from anywhere else it comes up from below. iOS's own zoom made that page smaller, with white round it, and
 * can't be timed. As in every flight (`flight.ts`) nothing in it changes size.
 */
export function CookFlight({
  recipeId,
  children,
}: {
  recipeId: string;
  /** `close` flies it back, and only then is the page gone. */
  children: (close: () => void) => ReactNode;
}) {
  const router = useRouter();
  const screen = useWindowDimensions();
  const { width, height } = screen;
  const insets = useSafeAreaInsets();
  const corner = phoneCorner(screen);
  const still = useReducedMotion();
  const [from] = useState(() => useCookFrom.getState().from);
  const item = useBarItem(true);
  const bar = item?.recipeId === recipeId ? item : null;
  const isUp = useStack((s) => s.bars.cook > 0);
  /** Out of the bar, or into it: only while it's there. */
  const [byBar, setByBar] = useState(from === 'bar');
  const [leaving, setLeaving] = useState(false);
  /** What's heavy waits for this: its videos. */
  const [there, setThere] = useState(from === 'nowhere');
  const grown = useSharedValue(from === 'nowhere' ? 1 : 0);
  const shown = useSharedValue(still && from !== 'nowhere' ? 0 : 1);
  const colors = useBarColors(bar);

  const arrived = () => setThere(true);
  const enter = useEffectEvent(() => {
    useCookFrom.setState({ from: 'below', up: true });
    if (from === 'nowhere') return;
    if (still) {
      grown.set(1);
      shown.set(withTiming(1, { duration: FADES }, () => scheduleOnRN(arrived)));
      return;
    }
    grown.set(
      withTiming(1, FLIES, (done) => {
        if (done) scheduleOnRN(arrived);
      }),
    );
  });
  useEffect(() => {
    enter();
    return () => useCookFrom.setState({ up: false });
  }, []);

  /** Tapped again on its way back, it turns round: by then it isn't leaving any more. */
  const goes = useSharedValue(false);
  const gone = () => {
    if (goes.get()) router.back();
  };
  const close = () => {
    if (leaving) return;
    goes.set(true);
    setLeaving(true);
    setByBar(from === 'bar' && isUp && bar !== null);
    // Only once it's there: iOS takes a page away for good, and gets stuck when that's asked for halfway.
    if (still)
      shown.set(
        withTiming(0, { duration: FADES }, (done) => {
          if (done) scheduleOnRN(gone);
        }),
      );
    else
      grown.set(
        withTiming(0, FLIES, (done) => {
          if (done) scheduleOnRN(gone);
        }),
      );
  };
  const turn = () => {
    goes.set(false);
    setLeaving(false);
    if (still) shown.set(withTiming(1, { duration: FADES }));
    else grown.set(withTiming(1, FLIES));
  };
  useEffect(() => {
    (globalThis as { shut?: () => void }).shut = close;
  });
  // Android's back button.
  const back = useEffectEvent(close);
  useEffect(() => {
    const heard = BackHandler.addEventListener('hardwareBackPress', () => {
      back();
      return true;
    });
    return () => heard.remove();
  }, []);

  const w = width - 2 * SIDE;
  const h = COOK_BAR_HEIGHT;
  const spot = { x: width / 2, y: height - aboveTabBar(insets.bottom) - h / 2, w, h, r: ROUND };
  const stage = useAnimatedStyle(() => ({ opacity: shown.get() }));
  // All the way there its corners are the phone's own: square.
  const frame = useAnimatedStyle(() => {
    const g = grown.get();
    if (byBar) return frameAt(g, spot, screen, g === 1 ? 0 : corner);
    return {
      borderRadius: g === 1 ? 0 : corner,
      transform: [{ translateX: 0 }, { translateY: height * (1 - g) }, { scale: 1 }],
    };
  });
  const lower = useAnimatedStyle(() => {
    const g = grown.get();
    if (byBar) return lowerAt(g, spot, screen, g === 1 ? 0 : corner);
    return { borderRadius: 0, transform: [{ translateY: 0 }] };
  });
  // The lower window is slid up to cut the bottom: the page takes that back, so its top stays the frame's.
  const inside = useAnimatedStyle(() => {
    const slid = byBar ? lowerAt(grown.get(), spot, screen, 0).transform[0].translateY : 0;
    return { transform: [{ translateY: -slid }] };
  });
  /** How much of it is the bar by now. */
  const turned = useAnimatedStyle(() => ({
    opacity: byBar ? interpolate(grown.get(), [0, TURNS], [1, 0], 'clamp') : 0,
  }));
  // The border, on the edge of what shrinks: its upper corners are the frame's, its lower ones the lower window's.
  const upperEdge = useAnimatedStyle(() => ({
    borderRadius: frameAt(grown.get(), spot, screen, corner).borderRadius,
  }));
  const lowerEdge = useAnimatedStyle(() => ({
    borderRadius: lowerAt(grown.get(), spot, screen, corner).borderRadius,
  }));
  // The bar's words and icon, at their own size in the middle of it.
  const face = useAnimatedStyle(() => ({
    transform: [{ translateY: (spot.y - height / 2) * (1 - grown.get()) }],
  }));
  const dim = useAnimatedStyle(() => ({ opacity: 0.5 * grown.get() * shown.get() }));

  const fill = { position: 'absolute', top: 0, left: 0, width, height } as const;
  const cut = { ...fill, overflow: 'hidden', borderCurve: 'continuous' } as const;
  return (
    <View className="flex-1 overflow-hidden" accessibilityViewIsModal>
      <Reanimated.View pointerEvents="none" className="bg-scrim" style={[fill, dim]} />
      <Reanimated.View pointerEvents={leaving ? 'none' : 'auto'} style={[fill, stage]}>
        <Reanimated.View style={[cut, frame]}>
          <Reanimated.View style={[cut, lower]}>
            <Reanimated.View style={[fill, inside]}>
              <OnVideo>
                <View className="flex-1 bg-background">
                  <PlayersWait value={!there}>{children(close)}</PlayersWait>
                </View>
              </OnVideo>
            </Reanimated.View>
            <Reanimated.View pointerEvents="none" style={[fill, turned]}>
              <View style={[fill, { backgroundColor: colors.fill }]} />
              <Reanimated.View
                className="border border-surface-subtle"
                style={[fill, lowerEdge, { borderCurve: 'continuous' }]}
              />
              <Reanimated.View style={[fill, inside]}>
                <Reanimated.View
                  className="border border-surface-subtle"
                  style={[fill, upperEdge, { borderCurve: 'continuous' }]}
                />
              </Reanimated.View>
            </Reanimated.View>
          </Reanimated.View>
        </Reanimated.View>
        {bar && byBar ? (
          <Reanimated.View
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[fill, turned]}>
            <Reanimated.View className="flex-1 justify-center px-5" style={face}>
              <BarFace {...bar} />
            </Reanimated.View>
          </Reanimated.View>
        ) : null}
      </Reanimated.View>
      {/* The bar takes a tap already while it's still on its way into it. */}
      {leaving && byBar ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Continue cooking"
          onPress={() => {
            haptic('tap');
            turn();
          }}
          className="absolute"
          style={{ left: SIDE, right: SIDE, top: spot.y - h / 2, height: h }}
        />
      ) : null}
    </View>
  );
}
