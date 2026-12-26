import { useState } from 'react';
import { Animated, useWindowDimensions, View } from 'react-native';

import { Text } from '@/ui';

import { Cube } from './cube';

/** The banner's height: the title, 11 above and below, with the cube beside it. */
export const BANNER = 52;
/** How far the first head scrolls while its title shrinks into the banner. */
/** How far the head scrolls after the cube starts before the title starts, so they're staggered. */
const TITLE_LAG = 24;
/** The salt cube: in the hero head, and in the banner. */
const CUBE = 56;
const CUBE_SMALL = 16;
/** The hero head's cube centre from the head's top: 24 above, then half of it. */
const CUBE_MID = 24 + CUBE / 2;
/** The hero head's title (title type, 42 tall) centre from the head's top: 24 + cube + 18 + 21. */
const TITLE_MID = 24 + CUBE + 18 + 21;
/**
 * Caps fill only the top of their line, so the head's spacing and the banner's centring are
 * corrected by eye: the title's line sits 18 under the cube and 3 into the line below it, so
 * the gaps you see either side of the caps match (about 16); and the landed title drops 4.
 */
const CAPS_DROP = 4;
/** How far the head scrolls while its cube shrinks into the banner's (before the title lands). */
const CUBE_RIDE = 60;

/** How sharp the settle is: higher eases out harder, with a longer, flatter tail. */
const TAIL = 4;

/**
 * Scroll-driven, eased: maps `scrollY` from `a` to `b` onto `from` to `to`. It leaves at `lead`
 * times the straight line's speed (keep pace with something that was riding the scroll, or 2
 * for a brisk start) and settles into `to` along a long tail (`TAIL`). Clamped.
 * f(t) = 1 - (1 - t)^TAIL (1 + (TAIL - lead) t): f'(0) = lead, flat at 1, never backs up.
 */
function eased(
  scrollY: Animated.Value,
  [a, b]: [number, number],
  [from, to]: [number, number],
  lead = 2,
) {
  const steps = 24;
  const inputRange: number[] = [];
  const outputRange: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const f = 1 - (1 - t) ** TAIL * (1 + (TAIL - lead) * t);
    inputRange.push(a + (b - a) * t);
    outputRange.push(from + (to - from) * f);
  }
  return scrollY.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
}
/** The banner title is the title type at heading size (24 of 44). */
const SHRUNK = 24 / 44;
/** Where the banner title starts: the page margin, or after the cube and its gap. */
const MARGIN = 20;
const AFTER_CUBE = MARGIN + CUBE_SMALL + 10;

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
 * A section's head in the feed (design system 14). The first is the hero, centred: the salt cube
 * (56), 16, the serif title, 8, one muted line, with 24 above and 20 below; as its title nears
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
  const swap = top + TITLE_LAG;
  return (
    <View
      accessibilityRole="header"
      className="items-center px-5 pt-6 pb-2"
      onLayout={(e) => onHeight(e.nativeEvent.layout.height)}>
      {/* The cube's place: the banner draws it, so it can shrink into the banner's (see HeroBanner). */}
      <View className="h-14 w-14" style={{ marginBottom: 18 }} />
      <Animated.View
        style={{
          marginBottom: -3,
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
 * and drifts left into place; once it lands the banner turns solid and the cube fades in left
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
      // Clipped to the list, so a banner pushed up and away never draws over the top bar.
      className="absolute inset-0 overflow-hidden">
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
  // The title's own width, to land its left edge just after the cube.
  const [titleWidth, setTitleWidth] = useState(0);
  const pinned = pinnedAt(spot.top);
  // The title starts a moment after the cube and lands last.
  const start = spot.top + TITLE_LAG;
  const shrink: [number, number] = [start, pinned];
  const cube: [number, number] = [spot.top, spot.top + CUBE_RIDE];
  // Where the title's centre is when it takes over (it has been riding with the scroll).
  const titleY = TITLE_MID - TITLE_LAG;
  const landX = AFTER_CUBE + (titleWidth * SHRUNK) / 2 - width / 2;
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
      {/* The cube: the head's, riding up with it while it shrinks and drifts left, until it is the
          banner's, 16 at the margin, before the title arrives beside it. */}
      <Animated.View
        className="absolute top-0 left-0"
        style={{
          transform: [
            {
              translateX: eased(scrollY, cube, [
                (width - CUBE) / 2,
                MARGIN + (CUBE_SMALL - CUBE) / 2,
              ]),
            },
            {
              // Pulled down with the list (overscroll), then up into the banner, easing in.
              translateY: Animated.add(
                scrollY.interpolate({
                  inputRange: [spot.top - 1000, spot.top],
                  outputRange: [1000, 0],
                  extrapolate: 'clamp',
                }),
                eased(
                  scrollY,
                  cube,
                  [CUBE_MID - CUBE / 2, (BANNER - CUBE) / 2],
                  CUBE_RIDE / (CUBE_MID - BANNER / 2),
                ),
              ),
            },
            {
              scale: eased(scrollY, cube, [1, CUBE_SMALL / CUBE]),
            },
          ],
        }}>
        <Cube size={CUBE} colorToken="--color-text" />
      </Animated.View>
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
              // Rides with the head's title, then eases into the middle of the banner.
              translateY: Animated.add(
                scrollY.interpolate({
                  inputRange: [start - 1000, start],
                  outputRange: [1000, 0],
                  extrapolate: 'clamp',
                }),
                eased(
                  scrollY,
                  shrink,
                  [titleY - 21, BANNER / 2 - 21],
                  (pinned - start) / (titleY - BANNER / 2),
                ),
              ),
            },
          ],
        }}>
        <Animated.View
          onLayout={(e) => setTitleWidth(e.nativeEvent.layout.width)}
          style={{
            transform: [
              {
                translateX: eased(scrollY, shrink, [0, landX]),
              },
              {
                translateY: eased(scrollY, shrink, [0, CAPS_DROP]),
              },
              {
                scale: eased(scrollY, shrink, [1, SHRUNK]),
              },
            ],
          }}>
          <Text variant="title">{spot.title}</Text>
        </Animated.View>
      </Animated.View>
    </>
  );
}
