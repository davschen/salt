import { BlurView } from 'expo-blur';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

/**
 * Glass fill (design system section 12): the media behind is blurred, then tinted with the
 * glass token on top, inside a clipped pill or circle. Internal to the library: Badge and
 * IconButton use it.
 */
export type GlassTone = 'light' | 'dark';

const TINT: Record<GlassTone, string> = {
  light: 'bg-glass border-glass-subtle',
  dark: 'bg-glass-dark border-glass-dark-subtle',
};

export function GlassFill({
  tone,
  className,
  contentClassName,
  contentStyle,
  children,
}: {
  tone: GlassTone;
  /** Shape of the fill (height, width, rounded-full, self alignment). */
  className: string;
  /** Layout of what sits on the glass (flex-row, items-center, gap). */
  contentClassName: string;
  contentStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  return (
    <View className={`overflow-hidden ${className}`}>
      <BlurView intensity={24} tint="default" style={StyleSheet.absoluteFill} />
      <View className={`absolute inset-0 rounded-full border ${TINT[tone]}`} />
      {/* zIndex keeps the content above the absolutely positioned blur and tint on every platform */}
      <View className={`flex-1 ${contentClassName}`} style={[{ zIndex: 1 }, contentStyle]}>
        {children}
      </View>
    </View>
  );
}
