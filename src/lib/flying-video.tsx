import type { ComponentProps, ReactNode } from 'react';
import Animated from 'react-native-reanimated';

type Style = ComponentProps<typeof Animated.View>['style'];

/** The video on its way (`flight.ts`): on a stage as big as the screen, in a frame that crops it. */
export function FlyingVideo({
  screen: { width, height },
  whole,
  full,
  stage,
  frame,
  inside,
  children,
}: {
  screen: { width: number; height: number };
  /** The video's size on the full screen (`wholeOf`), and the frame's height before it's scaled. */
  whole: { width: number; height: number };
  full: number;
  /** Animated: `looseAt`, `frameAt` and `insideAt`. */
  stage: Style;
  frame: Style;
  inside: Style;
  /** The video, filling its place. */
  children: ReactNode;
}) {
  const at = { position: 'absolute', top: 0, left: 0, width, overflow: 'hidden' } as const;
  return (
    <Animated.View pointerEvents="none" style={[{ ...at, height }, stage]}>
      <Animated.View style={[{ ...at, height: full }, frame]}>
        <Animated.View
          style={[
            {
              position: 'absolute',
              left: (width - whole.width) / 2,
              top: (full - whole.height) / 2,
              ...whole,
            },
            inside,
          ]}>
          {children}
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}
