import { useEffect, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

/**
 * Bottom sheet (design system registry): a real layer on the surface fill (with its subtle border) with a 28 top
 * radius, the overlay shadow, a grab handle and a 42% scrim. Sized to its content, at most 80%
 * of the screen, scrolling inside. Close by tapping the scrim or the handle, or by dragging down
 * anywhere on the sheet once its content is scrolled to the top (like Instagram's comments).
 * Lifts above the keyboard; with Reduce Motion on, it appears without sliding.
 */
export type SheetProps = {
  open: boolean;
  /** Called when the person asks to close; the parent then sets `open` to false. */
  onClose: () => void;
  /** Spoken name of the sheet. */
  label: string;
  children: ReactNode;
};

const EASE = Easing.bezier(0.2, 0.8, 0.2, 1);

export function Sheet({ open, onClose, label, children }: SheetProps) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const shadow = useCSSVariable('--shadow-overlay') as string | undefined;
  const [mounted, setMounted] = useState(open);
  const [progress] = useState(() => new Animated.Value(0));
  const [drag] = useState(() => new Animated.Value(0));
  // Mount as soon as it opens (state adjusted during render, not in an effect).
  if (open && !mounted) setMounted(true);

  const still = useReduceMotion();

  useEffect(() => {
    if (open) {
      drag.setValue(0);
      Animated.timing(progress, {
        toValue: 1,
        duration: still ? 0 : 320,
        easing: EASE,
        useNativeDriver: true,
      }).start();
    } else if (mounted) {
      Animated.timing(progress, {
        toValue: 0,
        duration: still ? 0 : 240,
        easing: EASE,
        useNativeDriver: true,
      }).start(() => setMounted(false));
    }
  }, [open, mounted, progress, drag, still]);

  // The gesture and the scroll listener share where the content is scrolled to.
  const [{ pan, onScroll }] = useState(() => {
    let top = 0;
    return {
      onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        top = e.nativeEvent.contentOffset.y;
      },
      pan: PanResponder.create({
        // Capture: a downward drag at the top belongs to the sheet, not to the list inside it.
        onMoveShouldSetPanResponderCapture: (_, g) =>
          top <= 0 && g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx) * 1.5,
        onMoveShouldSetPanResponder: (_, g) => g.dy > 4 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
        onPanResponderRelease: (_, g) => {
          if (g.dy > 80 || g.vy > 0.8) onClose();
          else Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start();
        },
      }),
    };
  });

  if (!mounted) return null;

  const translateY = Animated.add(
    progress.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }),
    drag,
  );

  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose} statusBarTranslucent>
      {/* Animated views carry only motion; classes go on plain Views (className is not reliable
          on animated components on native). */}
      <Animated.View
        style={{ position: 'absolute', inset: 0, opacity: Animated.multiply(progress, 0.42) }}>
        {/* Tapping the scrim closes; screen readers use the handle's Close button instead. */}
        <Pressable
          accessible={false}
          importantForAccessibility="no"
          className="flex-1 bg-scrim"
          onPress={onClose}
        />
      </Animated.View>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        pointerEvents="box-none"
        className="absolute inset-0 justify-end">
        <Animated.View style={{ transform: [{ translateY }] }}>
          <View
            {...pan.panHandlers}
            accessibilityViewIsModal
            accessibilityLabel={label}
            className="rounded-t-xl border-t border-surface-subtle bg-surface"
            style={{ maxHeight: height * 0.8, boxShadow: shadow }}>
            <View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={onClose}
                className="h-8 items-center justify-center">
                <View className="h-1.25 w-9 rounded-full bg-surface-strong" />
              </Pressable>
            </View>
            <ScrollView
              contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
              scrollEventThrottle={16}
              onScroll={onScroll}
              bounces={false}>
              {children}
            </ScrollView>
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Whether the person has Reduce Motion on (React Native's own check, no animation library). */
function useReduceMotion() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((v) => live && setOn(v));
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setOn);
    return () => {
      live = false;
      sub.remove();
    };
  }, []);
  return on;
}
