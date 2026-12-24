import type { ComponentProps, ReactNode } from 'react';
import Animated from 'react-native-reanimated';

type Style = ComponentProps<typeof Animated.View>['style'];

/**
 * The video on its way (`flight.ts`): on a stage as big as the screen, behind two windows that crop it
 * to its frame, with what's on the video in there too. Nothing in here changes size.
 */
export function FlyingVideo({
  screen: { width, height },
  whole,
  stage,
  frame,
  lower,
  inside,
  video,
  children,
}: {
  screen: { width: number; height: number };
  /** The video's size on the full screen (`wholeOf`). */
  whole: { width: number; height: number };
  /** Animated: `looseAt`, `frameAt`, `lowerAt` and `insideAt`. */
  stage: Style;
  frame: Style;
  lower: Style;
  inside: Style;
  /** Filling its place. */
  video: ReactNode;
  /** As big as the screen, and on the frame's bottom at any size. */
  children?: ReactNode;
}) {
  const at = { position: 'absolute', top: 0, left: 0 } as const;
  const window = { ...at, width, height, overflow: 'hidden', borderCurve: 'continuous' } as const;
  const touch = children ? 'box-none' : 'none';
  return (
    <Animated.View pointerEvents={touch} style={[{ ...at, width, height }, stage]}>
      <Animated.View pointerEvents={touch} style={[window, frame]}>
        <Animated.View pointerEvents={touch} style={[window, lower]}>
          <Animated.View pointerEvents="none" style={[{ ...at, ...whole }, inside]}>
            {video}
          </Animated.View>
          {children}
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}
