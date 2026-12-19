import { Animated, View } from 'react-native';

import { Text } from '@/ui';

import { Mark } from './mark';

/** The banner's height: a 24 claw and the title, 14 above and below. */
export const BANNER = 52;
/** How far a section's head scrolls while its claw hands over from in-feed to the banner. */
const HANDOFF = 40;

export type SectionSpot = { title: string; subtitle: string; top: number; height: number };

/**
 * A section's head in the feed (design system 14): the claw, then the serif title, then one
 * muted line, 4 apart, with 24 above and 20 below. As it scrolls up under the top, the claw
 * shrinks, drifts down and fades, handing over to the banner (see `SectionBanners`).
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
  const range = [top, top + HANDOFF];
  return (
    <View
      accessibilityRole="header"
      className="gap-1 px-5 pt-6 pb-5"
      onLayout={(e) => onHeight(e.nativeEvent.layout.height)}>
      <Animated.View
        className="self-start"
        style={{
          opacity: scrollY.interpolate({
            inputRange: [top + 8, top + HANDOFF],
            outputRange: [1, 0],
            extrapolate: 'clamp',
          }),
          transform: [
            {
              translateY: scrollY.interpolate({
                inputRange: range,
                outputRange: [0, 20],
                extrapolate: 'clamp',
              }),
            },
            {
              scale: scrollY.interpolate({
                inputRange: range,
                outputRange: [1, 0.6],
                extrapolate: 'clamp',
              }),
            },
          ],
        }}>
        <Mark size={48} colorToken="--color-text" />
      </Animated.View>
      <Text variant="title">{title}</Text>
      <Text tone="muted">{subtitle}</Text>
    </View>
  );
}

/**
 * The banners pinned under the top bar, one per section: the claw left of the title. A
 * section's banner claw fades in from the right as its in-feed claw fades out; its background
 * then turns solid (the head's title slides under it) and its title fades in. The next section's head pushes it up
 * and away, then hands over to its own banner. Drawn only; taps go to the feed below.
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
        // Solid as soon as its claw has arrived, so the head's title slides under it cleanly.
        const solidAt = spot.top + HANDOFF - 8;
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
                  inputRange: [solidAt, solidAt + 12],
                  outputRange: [0, 1],
                  extrapolate: 'clamp',
                }),
              }}
            />
            <View className="flex-1 flex-row items-center gap-2.5 px-5">
              <Animated.View
                style={{
                  opacity: scrollY.interpolate({
                    inputRange: [spot.top + 8, spot.top + HANDOFF],
                    outputRange: [0, 1],
                    extrapolate: 'clamp',
                  }),
                  transform: [
                    {
                      translateX: scrollY.interpolate({
                        inputRange: [spot.top + 8, spot.top + HANDOFF],
                        outputRange: [16, 0],
                        extrapolate: 'clamp',
                      }),
                    },
                  ],
                }}>
                <Mark size={24} colorToken="--color-text" />
              </Animated.View>
              <Animated.View
                style={{
                  opacity: scrollY.interpolate({
                    inputRange: [solidAt + 8, solidAt + 24],
                    outputRange: [0, 1],
                    extrapolate: 'clamp',
                  }),
                }}>
                <Text className="font-display text-heading uppercase">{spot.title}</Text>
              </Animated.View>
            </View>
          </Animated.View>
        );
      })}
    </View>
  );
}
