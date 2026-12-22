import { Maximize2, Minimize2 } from 'lucide-react-native';
import { useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { BackHandler, Pressable, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';
import { scheduleOnRN } from 'react-native-worklets';

import { IconButton } from '@/ui';

/** The card's shape, width over height. */
const CARD = 2 / 3;
/** Out to full screen: quick, no overshoot (there's nowhere to overshoot to). */
const GROW = { mass: 1, damping: 30, stiffness: 260, overshootClamping: true };
/** Back into the card: a little bounce as it lands. */
const SHRINK = { mass: 1, damping: 17, stiffness: 190 };

/**
 * The video as a 2:3 card that grows to the whole screen from where it is, showing the whole
 * frame, and springs back into the card when closed or dragged down.
 *
 * The card's place in the layout never changes: what grows is a clipping box over it, past its
 * edges. The video inside keeps its size and is only scaled, because resizing a native video
 * layer animates on its own clock (it used to jump to the corner first).
 */
export function ExpandableVideo({
  video,
  aspect,
  overlay,
  canExpand,
  full,
  onFull,
  onPress,
}: {
  video: ReactNode;
  /** The video's own shape, width over height. */
  aspect: number;
  /** Drawn in the middle, over the video (the play button). */
  overlay: ReactNode;
  canExpand: boolean;
  full: boolean;
  onFull: (full: boolean) => void;
  onPress: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const radius = parseFloat(String(useCSSVariable('--radius-lg'))) || 0;
  const slot = useRef<ComponentRef<typeof View>>(null);

  /** Where the card is on the screen, while the video is anywhere but resting in it. */
  const card = useSharedValue<{ x: number; y: number; w: number; h: number } | null>(null);
  /** 0 in the card, 1 full screen. */
  const grown = useSharedValue(0);
  const dragX = useSharedValue(0);
  const dragY = useSharedValue(0);

  const open = () =>
    slot.current?.measureInWindow((x, y, w, h) => {
      card.set({ x, y, w, h });
      onFull(true);
      grown.set(withSpring(1, GROW));
    });
  // The header and the fields come back as the video lands, not over it.
  const landing = () => setTimeout(() => onFull(false), 180);
  const close = (velocity = 0) => {
    'worklet';
    dragX.set(withSpring(0, SHRINK));
    dragY.set(withSpring(0, { ...SHRINK, velocity }));
    grown.set(
      withSpring(0, SHRINK, (finished) => {
        if (finished) card.set(null);
      }),
    );
    scheduleOnRN(landing);
  };

  useEffect(() => {
    if (!full) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => back.remove();
    // `close` only touches shared values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [full]);

  // Dragging down: the video follows the finger, getting smaller, the editor showing behind it.
  const pan = Gesture.Pan()
    .enabled(full)
    .activeOffsetY(10)
    .onChange((e) => {
      const down = Math.max(0, e.translationY);
      dragX.set(e.translationX * 0.6);
      dragY.set(down);
      grown.set(1 - Math.min(1, down / H) * 0.7);
    })
    .onEnd((e) => {
      if (e.translationY > 90 || e.velocityY > 700) {
        close(e.velocityY);
        return;
      }
      dragX.set(withSpring(0, GROW));
      dragY.set(withSpring(0, GROW));
      grown.set(withSpring(1, GROW));
    });

  const backdrop = useAnimatedStyle(() => {
    const c = card.get();
    return {
      left: c ? -c.x : 0,
      top: c ? -c.y : 0,
      opacity: c ? Math.max(0, Math.min(1, grown.get())) : 0,
    };
  });
  const box = useAnimatedStyle(() => {
    const c = card.get();
    const g = c ? grown.get() : 0;
    const edge = c ?? { x: 0, y: 0, w: W, h: H };
    return {
      left: -edge.x * g,
      top: -edge.y * g,
      right: -(W - edge.x - edge.w) * g,
      bottom: -(H - edge.y - edge.h) * g,
      borderRadius: Math.max(0, radius * (c ? 1 - g + Math.min(1, dragY.get() / 40) * g : 1)),
      transform: [{ translateX: dragX.get() }, { translateY: dragY.get() }],
    };
  });

  // In the card the video covers it: as wide as the card, or as tall, whichever leaves no gap.
  const across = Math.max(1, aspect / CARD);
  const down = Math.max(1, CARD / aspect);
  const inside = useAnimatedStyle(() => {
    const c = card.get();
    if (!c)
      return {
        width: `${across * 100}%`,
        height: `${down * 100}%`,
        left: `${(1 - across) * 50}%`,
        top: `${(1 - down) * 50}%`,
        transform: [{ scale: 1 }],
      };
    const g = grown.get();
    const width = c.w * across;
    const height = c.h * down;
    // Full screen it fits whole: as wide as the screen, or as tall.
    const fit = Math.min(W, H * aspect) / width;
    return {
      width,
      height,
      left: (c.w + (W - c.w) * g - width) / 2,
      top: (c.h + (H - c.h) * g - height) / 2,
      transform: [{ scale: 1 + (fit - 1) * g }],
    };
  });
  const corner = useAnimatedStyle(() => ({
    bottom: 12 + insets.bottom * Math.max(0, card.get() ? grown.get() : 0),
  }));

  return (
    <View
      ref={slot}
      collapsable={false}
      className="aspect-[2/3] h-full"
      // Never wider than the page (with the keyboard down there's height to spare).
      style={{ maxHeight: ((W - 40) * 3) / 2 }}>
      <Animated.View
        pointerEvents={full ? 'auto' : 'none'}
        className="absolute bg-background"
        style={[{ width: W, height: H }, backdrop]}
      />
      <GestureDetector gesture={pan}>
        <Animated.View className="absolute overflow-hidden" style={box}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Play or pause"
            onPress={onPress}
            className="flex-1">
            <Animated.View className="absolute" style={inside}>
              {video}
            </Animated.View>
          </Pressable>
          <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
            {overlay}
          </View>
          {canExpand ? (
            <Animated.View className="absolute right-3" style={corner}>
              <IconButton
                icon={full ? Minimize2 : Maximize2}
                iconSize={16}
                variant="glass"
                label={full ? 'Close full screen' : 'Full screen'}
                onPress={() => (full ? close() : open())}
              />
            </Animated.View>
          ) : null}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}
