import { Image } from 'expo-image';
import { Text, View } from 'react-native';

/** Avatar (design system registry). Photo, or initials in Instrument Serif on the secondary fill. */
/** `card`: beside the two lines of a card. */
export type AvatarSize = 'xs' | 'card' | 'sm' | 'md' | 'lg' | 'xl';

const SIZE: Record<AvatarSize, { box: string; px: number; font: number }> = {
  xs: { box: 'h-6 w-6', px: 24, font: 13 },
  card: { box: 'h-7 w-7', px: 28, font: 14 },
  sm: { box: 'h-8 w-8', px: 32, font: 16 },
  md: { box: 'h-10 w-10', px: 40, font: 20 },
  lg: { box: 'h-16 w-16', px: 64, font: 32 },
  xl: { box: 'h-24 w-24', px: 96, font: 48 },
};

/** "Maria's kitchen" → "MK"; one initial at xs. */
export function initials(name: string, size: AvatarSize): string {
  const words = name
    .replace(/[^\p{L}\s]/gu, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const letters = words.slice(0, size === 'xs' ? 1 : 2).map((w) => w[0]);
  return letters.join('').toUpperCase();
}

export type AvatarProps = { name: string; size?: AvatarSize; photo?: string };

export function Avatar({ name, size = 'sm', photo }: AvatarProps) {
  const s = SIZE[size];
  return (
    <View
      accessibilityLabel={name}
      className={`${s.box} items-center justify-center overflow-hidden rounded-full border border-secondary-subtle bg-secondary`}>
      {photo ? (
        <Image source={photo} style={{ width: s.px, height: s.px }} contentFit="cover" />
      ) : (
        <Text
          className="font-display text-on-secondary"
          // No lineHeight: a line height tighter than the font's own pushes the glyphs off center
          // on iOS. At the natural height, Instrument Serif's caps sit 0.02em above the middle
          // (ascent 0.99, descent 0.31, cap height 0.72), so nudge them down by that much.
          style={{
            fontSize: s.font,
            letterSpacing: 0,
            includeFontPadding: false,
            textAlignVertical: 'center',
            transform: [{ translateY: s.font * 0.02 }],
          }}>
          {initials(name, size)}
        </Text>
      )}
    </View>
  );
}
