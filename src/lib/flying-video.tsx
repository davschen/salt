import type { ComponentProps, ReactNode } from 'react';
import Animated from 'react-native-reanimated';

type Style = ComponentProps<typeof Animated.View>['style'];

/**
 * The video on its way (`flight.ts`): on a stage as big as the screen, in a frame that crops it, with
 * what's on the video in there too.
 */
export function FlyingVideo({
  screen: { width, height },
  whole,
  stage,
  frame,
  inside,
  video,
  children,
}: {
  screen: { width: number; height: number };
  /** The video's size on the full screen (`wholeOf`). */
  whole: { width: number; height: number };
  /** Animated: `looseAt`, `frameAt` and `insideAt`. */
  stage: Style;
  frame: Style;
  inside: Style;
  /** Filling its place. */
  video: ReactNode;
  children?: ReactNode;
}) {
  const at = { position: 'absolute', top: 0, left: 0 } as const;
  return (
    <Animated.View
      pointerEvents={children ? 'box-none' : 'none'}
      style={[{ ...at, width, height }, stage]}>
      <Animated.View style={[{ ...at, overflow: 'hidden', borderCurve: 'continuous' }, frame]}>
        <Animated.View pointerEvents="none" style={[{ ...at, ...whole }, inside]}>
          {video}
        </Animated.View>
        {children}
      </Animated.View>
    </Animated.View>
  );
}
