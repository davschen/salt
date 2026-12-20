import { useState } from 'react';
import { Animated, useWindowDimensions, View } from 'react-native';

import { Text } from '@/ui';

import { Mark } from './mark';

/** The banner's height: the title, 11 above and below, with the claw beside it. */
export const BANNER = 52;
/** How far the first head scrolls while its title shrinks into the banner. */
const HANDOFF = 40;
/** The hero head's title (title type, 42 tall) centre from the head's top: 24 + claw 96 + 16 + 21. */
const TITLE_MID = 157;
/** The banner title is the title type at heading size (24 of 44). */
const SHRUNK = 24 / 44;
/** The banner claw (24) and its gap (10) to the title, before the shrink. */
const CLAW = 24 / SHRUNK;
const CLAW_GAP = 10 / SHRUNK;
/** Where the banner title starts: the page margin, or after the claw and its gap. */
const MARGIN = 20;
const AFTER_CLAW = MARGIN + 24 + 10;

export type SectionSpot = {
  title: string;
  subtitle: string;
  top: number;
  height: number;
  /** The first section opens with the big head; the rest open with just their banner. */
  hero: boolean;
};

/** The scroll offset at which a hero title has shrunk into its banner. */
const pinnedAt = (top: number) => top + TITLE_MID - BANNER / 2;

/** A banner's title: serif caps at heading size. */
function BannerTitle({ title }: { title: string }) {
  return <Text className="font-display text-heading uppercase">{title}</Text>;
}

/**
 * A section's head in the feed (design system 14). The first is the hero, centred: the claw
 * (96), 16, the serif title, 8, one muted line, with 24 above and 20 below; as its title nears
 * the top it hands over to the banner's copy, which shrinks into place (see `SectionBanners`).
 * Later sections open with just their banner, which scrolls up and pins.
 */
export function SectionHead({
  title,
  subtitle,
  hero,
  top,
  scrollY,
  onHeight,
}: {
  title: string;
  subtitle: string;
  hero: boolean;
  /** Where this head sits in the scrolled content (0 until measured). */
  top: number;
  scrollY: Animated.Value;
  onHeight: (height: number) => void;
}) {
  if (!hero)
    return (
      <View
        accessibilityRole="header"
        accessibilityLabel={`${title}. ${subtitle}`}
        className="justify-center border-b border-background-strong bg-background px-5"
        style={{ height: BANNER }}
        onLayout={(e) => onHeight(e.nativeEvent.layout.height)}>
        <BannerTitle title={title} />
      </View>
    );
  const swap = pinnedAt(top) - HANDOFF;
  return (
    <View
      accessibilityRole="header"
      className="items-center px-5 pt-6 pb-5"
      onLayout={(e) => onHeight(e.nativeEvent.layout.height)}>
      <View className="mb-4">
        <Mark size={96} colorToken="--color-text" />
      </View>
      <Animated.View
        className="mb-2"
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
 * The banners pinned under the top bar, one per section, left-aligned. The first section's
 * title, as it nears the top, is taken over by the banner's copy, which shrinks to heading size
 * and drifts left into place; once it lands the banner turns solid and the claw fades in left
 * of it. Later sections' banners are their in-feed heads, pinned once they reach the top. The
 * next section pushes a banner up and away. Drawn only; taps go to the feed below.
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
            {spot.hero ? (
              <HeroBanner spot={spot} scrollY={scrollY} />
            ) : (
              <Animated.View
                className="absolute inset-0 justify-center border-b border-background-strong bg-background px-5"
                style={{
                  opacity: scrollY.interpolate({
                    inputRange: [spot.top - 1, spot.top],
                    outputRange: [0, 1],
                    extrapolate: 'clamp',
                  }),
                }}>
                <BannerTitle title={spot.title} />
              </Animated.View>
            )}
          </Animated.View>
        );
      })}
    </View>
  );
}

function HeroBanner({ spot, scrollY }: { spot: SectionSpot; scrollY: Animated.Value }) {
  const { width } = useWindowDimensions();
  // The title's own width, to land its left edge just after the claw.
  const [titleWidth, setTitleWidth] = useState(0);
  const pinned = pinnedAt(spot.top);
  const shrink = [pinned - HANDOFF, pinned];
  const landX = AFTER_CLAW + (titleWidth * SHRUNK) / 2 - width / 2;
  return (
    <>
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
          onLayout={(e) => setTitleWidth(e.nativeEvent.layout.width)}
          style={{
            transform: [
              {
                translateX: scrollY.interpolate({
                  inputRange: shrink,
                  outputRange: [0, landX],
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
    </>
  );
}
