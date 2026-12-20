import { Animated, View } from 'react-native';

import { Text } from '@/ui';

import { Mark } from './mark';

/** The banner's height: the title, 11 above and below, with the claw beside it. */
export const BANNER = 52;
/** How far a section's head scrolls while its title shrinks into the banner. */
const HANDOFF = 40;
/** The head's title (title type, 42 tall) centre, measured from the head's top: 24 + claw 96 + 8 + 21. */
const TITLE_MID = 149;
/** The banner title is the title type at heading size (24 of 44). */
const SHRUNK = 24 / 44;
/** The banner claw (24) and its gap (10) to the title, before the shrink. */
const CLAW = 24 / SHRUNK;
const CLAW_GAP = 10 / SHRUNK;

export type SectionSpot = { title: string; subtitle: string; top: number; height: number };

/** The scroll offset at which a section's title has shrunk into its banner. */
const pinnedAt = (spot: { top: number }) => spot.top + TITLE_MID - BANNER / 2;

/**
 * A section's head in the feed (design system 14), centred: the claw (96), the serif title, one
 * muted line, 8 apart, with 24 above and 20 below. As the title nears the top it hands over to
 * the banner's copy of it, which shrinks and drifts into place (see `SectionBanners`).
 */
export function SectionHead({
  title,
  subtitle,
  top,
  scrollY,
  onHeight,
}: {
  title: string;
  subtitle: string;
  /** Where this head sits in the scrolled content (0 until measured). */
  top: number;
  scrollY: Animated.Value;
  onHeight: (height: number) => void;
}) {
  const swap = pinnedAt({ top }) - HANDOFF;
  return (
    <View
      accessibilityRole="header"
      className="items-center gap-2 px-5 pt-6 pb-5"
      onLayout={(e) => onHeight(e.nativeEvent.layout.height)}>
      <Mark size={96} colorToken="--color-text" />
      <Animated.View
        style={{
          opacity: scrollY.interpolate({
            inputRange: [swap - 1, swap],
            outputRange: [1, 0],
            extrapolate: 'clamp',
          }),
        }}>
        <Text variant="title" className="text-center">
          {title}
        </Text>
      </Animated.View>
      <Text tone="muted" className="text-center">
        {subtitle}
      </Text>
    </View>
  );
}

/**
 * The banners pinned under the top bar, one per section. When a head's title nears the top, the
 * banner's copy takes its place, then shrinks to heading size and drifts right to make room;
 * once it has landed, the claw fades in beside it and the banner turns solid. The next
 * section's head pushes it up and away. Drawn only; taps go to the feed below.
 */
export function SectionBanners({
  spots,
  scrollY,
}: {
  spots: SectionSpot[];
  scrollY: Animated.Value;
}) {
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="absolute inset-x-0 top-0">
      {spots.map((spot, i) => {
        const next = spots[i + 1];
        const pinned = pinnedAt(spot);
        const shrink = [pinned - HANDOFF, pinned];
        const pushed = next
          ? scrollY.interpolate({
              inputRange: [next.top - BANNER, next.top],
              outputRange: [0, -BANNER],
              extrapolate: 'clamp',
            })
          : 0;
        return (
          <Animated.View
            key={spot.title}
            className="absolute inset-x-0 top-0"
            style={{ height: BANNER, transform: [{ translateY: pushed }] }}>
            <Animated.View
              className="absolute inset-0 border-b border-background-strong bg-background"
              style={{
                opacity: scrollY.interpolate({
                  inputRange: [pinned - 12, pinned],
                  outputRange: [0, 1],
                  extrapolate: 'clamp',
                }),
              }}
            />
            <Animated.View
              className="absolute inset-x-0 top-0 items-center"
              style={{
                opacity: scrollY.interpolate({
                  inputRange: [shrink[0] - 1, shrink[0]],
                  outputRange: [0, 1],
                  extrapolate: 'clamp',
                }),
                transform: [
                  {
                    // Rides with the head's title, then stops in the middle of the banner.
                    translateY: scrollY.interpolate({
                      inputRange: [pinned - 1000, pinned],
                      outputRange: [1000 + BANNER / 2 - 21, BANNER / 2 - 21],
                      extrapolate: 'clamp',
                    }),
                  },
                ],
              }}>
              <Animated.View
                style={{
                  transform: [
                    {
                      // Half the claw and its gap, so claw and title end up centred together.
                      translateX: scrollY.interpolate({
                        inputRange: shrink,
                        outputRange: [0, 17],
                        extrapolate: 'clamp',
                      }),
                    },
                    {
                      scale: scrollY.interpolate({
                        inputRange: shrink,
                        outputRange: [1, SHRUNK],
                        extrapolate: 'clamp',
                      }),
                    },
                  ],
                }}>
                <Animated.View
                  className="absolute"
                  style={{
                    right: '100%',
                    marginRight: CLAW_GAP,
                    top: (42 - CLAW) / 2,
                    opacity: scrollY.interpolate({
                      inputRange: [pinned, pinned + 16],
                      outputRange: [0, 1],
                      extrapolate: 'clamp',
                    }),
                  }}>
                  <Mark size={CLAW} colorToken="--color-text" />
                </Animated.View>
                <Text variant="title">{spot.title}</Text>
              </Animated.View>
            </Animated.View>
          </Animated.View>
        );
      })}
    </View>
  );
}
